import { Injectable } from '@nestjs/common';
import { PlaceCategory, User } from '@prisma/client';
import dayjs from 'dayjs';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../common/redis/redis.service';
import { MapQueryDto, SearchQueryDto, CategoryQueryDto, PlaceSort } from './dto/places-query.dto';

export type CongestionLevel = 'relaxed' | 'normal' | 'slightly_crowded' | 'crowded';

interface CongestionData {
  score: number;
  level: CongestionLevel;
  message: string;
  updatedAt: string;
  forecastJson?: string;
}

function scoreToLevel(score: number): CongestionLevel {
  if (score <= 3) return 'relaxed';
  if (score <= 5) return 'normal';
  if (score <= 7) return 'slightly_crowded';
  return 'crowded';
}

function levelToMessage(level: CongestionLevel, score: number): string {
  const messages: Record<CongestionLevel, string> = {
    relaxed: `여유로워요! 현재 혼잡도 ${score}/10`,
    normal: `보통이에요. 현재 혼잡도 ${score}/10`,
    slightly_crowded: `약간 붐벼요. 현재 혼잡도 ${score}/10`,
    crowded: `많이 붐벼요. 현재 혼잡도 ${score}/10`,
  };
  return messages[level];
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

@Injectable()
export class PlacesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  private async getCongestion(placeId: string): Promise<CongestionData> {
    const cached = await this.redis.hGetAll(`congestion:${placeId}`);
    if (cached && cached['score']) {
      return {
        score: Number(cached['score']),
        level: (cached['level'] as CongestionLevel) ?? scoreToLevel(Number(cached['score'])),
        message: cached['message'] ?? '',
        updatedAt: cached['updatedAt'] ?? new Date().toISOString(),
        forecastJson: cached['forecastJson'],
      };
    }
    // Fallback: 데이터 없을 때 기본값
    return {
      score: 0,
      level: 'relaxed',
      message: '혼잡도 정보를 불러오는 중입니다.',
      updatedAt: new Date().toISOString(),
    };
  }

  // FN-101: 지도 기반 혼잡도 조회
  async getMapPlaces(query: MapQueryDto) {
    const places = await this.prisma.place.findMany({
      where: {
        lat: { gte: query.swLat, lte: query.neLat },
        lng: { gte: query.swLng, lte: query.neLng },
        ...(query.categories?.length ? { category: { in: query.categories } } : {}),
      },
    });

    const results = await Promise.all(
      places.map(async (p) => {
        const congestion = await this.getCongestion(p.id);
        return {
          placeId: p.id,
          name: p.name,
          lat: Number(p.lat),
          lng: Number(p.lng),
          category: p.category,
          score: congestion.score,
          level: congestion.level,
        };
      }),
    );

    return results;
  }

  // FN-102: 장소 검색
  async searchPlaces(query: SearchQueryDto, user?: User | null) {
    const { q, categories, sort, page = 1, limit = 20 } = query;

    const places = await this.prisma.place.findMany({
      where: {
        name: { contains: q, mode: 'insensitive' },
        ...(categories?.length ? { category: { in: categories } } : {}),
      },
    });

    const withCongestion = await Promise.all(
      places.map(async (p) => {
        const congestion = await this.getCongestion(p.id);
        const distanceKm =
          user?.homeLat && user?.homeLng
            ? haversineKm(
                Number(user.homeLat),
                Number(user.homeLng),
                Number(p.lat),
                Number(p.lng),
              )
            : null;
        return { place: p, congestion, distanceKm };
      }),
    );

    // 정렬
    withCongestion.sort((a, b) => {
      if (sort === PlaceSort.NAME_ASC) return a.place.name.localeCompare(b.place.name);
      if (sort === PlaceSort.DISTANCE_ASC && a.distanceKm !== null && b.distanceKm !== null)
        return a.distanceKm - b.distanceKm;
      return a.congestion.score - b.congestion.score; // score_asc (default)
    });

    const total = withCongestion.length;
    const paginated = withCongestion.slice((page - 1) * limit, page * limit);

    return {
      results: paginated.map(({ place: p, congestion, distanceKm }) => ({
        placeId: p.id,
        name: p.name,
        category: p.category,
        score: congestion.score,
        level: congestion.level,
        distance: distanceKm ? Math.round(distanceKm * 1000) : null, // meters
        thumbnailUrl: p.thumbnailUrl,
      })),
      total,
      page,
      limit,
    };
  }

  // FN-103: 장소 상세 조회
  async getPlaceDetail(placeId: string, user?: User | null) {
    const place = await this.prisma.place.findUniqueOrThrow({ where: { id: placeId } });
    const congestion = await this.getCongestion(placeId);

    // 24h 혼잡도 히스토리
    const today = dayjs().format('YYYYMMDD');
    const yesterday = dayjs().subtract(1, 'day').format('YYYYMMDD');
    const historyRaw = [
      ...(await this.redis.lRange(`congestion:history:${placeId}:${yesterday}`, 0, -1)),
      ...(await this.redis.lRange(`congestion:history:${placeId}:${today}`, 0, -1)),
    ];

    const history = historyRaw.map((h) => {
      try {
        return JSON.parse(h) as { time: string; score: number | null; type: 'actual' | 'forecast' };
      } catch {
        return null;
      }
    }).filter(Boolean);

    // 예측 데이터
    let forecast: Array<{ time: string; score: number }> = [];
    if (congestion.forecastJson) {
      try {
        forecast = JSON.parse(congestion.forecastJson) as Array<{ time: string; score: number }>;
      } catch {
        forecast = [];
      }
    }

    // 추천 방문 시간대: 예측 score <= 3 구간
    const recommendedSlots = forecast
      .filter((f) => f.score <= 3)
      .map((f) => ({
        from: f.time,
        to: dayjs(f.time).add(1, 'hour').format('HH:mm'),
        predictedScore: f.score,
        label: '여유로운 시간대',
      }))
      .slice(0, 3);

    const isFavorite = user
      ? !!(await this.prisma.favorite.findUnique({
          where: { userId_placeId: { userId: user.id, placeId } },
        }))
      : false;

    const hasAlert = user
      ? !!(await this.prisma.alert.findUnique({
          where: { userId_placeId: { userId: user.id, placeId } },
        }))
      : false;

    return {
      placeId: place.id,
      name: place.name,
      category: place.category,
      congestion: {
        score: congestion.score,
        level: congestion.level,
        message: congestion.message || levelToMessage(congestion.level, congestion.score),
        updatedAt: congestion.updatedAt,
      },
      history,
      recommendedSlots,
      facilities: {
        hasNursing: place.hasNursing,
        hasStrollerAccess: place.hasStrollerAccess,
        hasKidsRestroom: place.hasKidsRestroom,
        hasStore: place.hasStore,
        note: place.facilityNote,
      },
      weather: null, // Sprint 2 이후 날씨 API 연동
      lat: Number(place.lat),
      lng: Number(place.lng),
      address: place.address,
      thumbnailUrl: place.thumbnailUrl,
      isOutdoor: place.isOutdoor,
      isFavorite,
      hasAlert,
    };
  }

  // FN-104: 카테고리별 탐색
  async getCategoryPlaces(query: CategoryQueryDto, user?: User | null) {
    const { category, sort, page = 1, limit = 20 } = query;

    const places = await this.prisma.place.findMany({
      where: { ...(category ? { category } : {}) },
    });

    const withCongestion = await Promise.all(
      places.map(async (p) => {
        const congestion = await this.getCongestion(p.id);
        const distanceKm =
          user?.homeLat && user?.homeLng
            ? haversineKm(
                Number(user.homeLat),
                Number(user.homeLng),
                Number(p.lat),
                Number(p.lng),
              )
            : null;
        return { place: p, congestion, distanceKm };
      }),
    );

    withCongestion.sort((a, b) => {
      if (sort === PlaceSort.NAME_ASC) return a.place.name.localeCompare(b.place.name);
      if (sort === PlaceSort.DISTANCE_ASC && a.distanceKm !== null && b.distanceKm !== null)
        return a.distanceKm - b.distanceKm;
      return a.congestion.score - b.congestion.score;
    });

    const total = withCongestion.length;
    const paginated = withCongestion.slice((page - 1) * limit, page * limit);

    // 가장 한가한 곳 배지
    const mostRelaxed = withCongestion[0];

    return {
      results: paginated.map(({ place: p, congestion, distanceKm }) => ({
        placeId: p.id,
        name: p.name,
        category: p.category,
        score: congestion.score,
        level: congestion.level,
        distance: distanceKm ? Math.round(distanceKm * 1000) : null,
        thumbnailUrl: p.thumbnailUrl,
        isMostRelaxed: p.id === mostRelaxed?.place.id,
      })),
      total,
      page,
      limit,
    };
  }
}
