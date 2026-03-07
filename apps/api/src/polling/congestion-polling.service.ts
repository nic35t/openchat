import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { DataSource } from '@prisma/client';
import dayjs from 'dayjs';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../common/redis/redis.service';
import { SeoulApiService } from './seoul-api.service';
import { SkPuzzleService } from './sk-puzzle.service';

type CongestionLevel = 'relaxed' | 'normal' | 'slightly_crowded' | 'crowded';

function scoreToLevel(score: number): CongestionLevel {
  if (score <= 3) return 'relaxed';
  if (score <= 5) return 'normal';
  if (score <= 7) return 'slightly_crowded';
  return 'crowded';
}

const CONGESTION_TTL = 600; // 10분
const HISTORY_TTL = 172800; // 48h

@Injectable()
export class CongestionPollingService {
  private readonly logger = new Logger(CongestionPollingService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly seoulApi: SeoulApiService,
    private readonly skPuzzle: SkPuzzleService,
  ) {}

  @Cron('*/5 * * * *') // 5분마다
  async pollAll() {
    this.logger.debug('Starting congestion polling...');
    const places = await this.prisma.place.findMany();

    await Promise.allSettled(
      places.map((place) => this.pollPlace(place)),
    );

    this.logger.debug(`Polling done. ${places.length} places updated.`);
  }

  private async pollPlace(place: {
    id: string;
    name: string;
    source: DataSource;
    sourceId: string;
  }) {
    let score: number | null = null;
    let message = '';
    let forecastJson: string | undefined;

    if (place.source === DataSource.seoul_api || place.source === DataSource.both) {
      const result = await this.seoulApi.fetchCongestion(place.sourceId);
      if (result) {
        score = result.score;
        message = result.message;
        forecastJson = JSON.stringify(result.forecast);
      }
    }

    if (
      (place.source === DataSource.sk_puzzle || place.source === DataSource.both) &&
      score === null
    ) {
      const result = await this.skPuzzle.fetchCongestion(place.sourceId);
      if (result) {
        score = result.score;
      }
    }

    if (score === null) {
      this.logger.warn(`No congestion data fetched for place ${place.id} (${place.name})`);
      return;
    }

    const level = scoreToLevel(score);
    const now = new Date().toISOString();

    // Redis 업데이트
    await this.redis.hSet(
      `congestion:${place.id}`,
      {
        score,
        level,
        message,
        updatedAt: now,
        ...(forecastJson ? { forecastJson } : {}),
      },
      CONGESTION_TTL,
    );

    // 히스토리 추가
    const today = dayjs().format('YYYYMMDD');
    const historyEntry = JSON.stringify({ time: now, score, type: 'actual' });
    await this.redis.rPush(
      `congestion:history:${place.id}:${today}`,
      historyEntry,
      HISTORY_TTL,
    );

    this.logger.debug(`[${place.name}] score=${score} level=${level}`);
  }
}
