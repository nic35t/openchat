import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import dayjs from 'dayjs';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../common/redis/redis.service';
import { SeoulApiService } from './seoul-api.service';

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
  ) {}

  @Cron('*/5 * * * *')
  async pollAll() {
    this.logger.debug('Starting congestion polling...');
    const places = await this.prisma.place.findMany();
    await Promise.allSettled(places.map((p) => this.pollPlace(p)));
    this.logger.debug(`Polling done. ${places.length} places updated.`);
  }

  private async pollPlace(place: { id: string; name: string; sourceId: string }) {
    const result = await this.seoulApi.fetchCongestion(place.sourceId);
    if (!result) {
      this.logger.warn(`No congestion data for place ${place.id} (${place.name})`);
      return;
    }

    const { score, message, forecast } = result;
    const level = scoreToLevel(score);
    const now = new Date().toISOString();

    await this.redis.hSet(
      `congestion:${place.id}`,
      {
        score,
        level,
        message,
        updatedAt: now,
        forecastJson: JSON.stringify(forecast),
      },
      CONGESTION_TTL,
    );

    const today = dayjs().format('YYYYMMDD');
    await this.redis.rPush(
      `congestion:history:${place.id}:${today}`,
      JSON.stringify({ time: now, score, type: 'actual' }),
      HISTORY_TTL,
    );

    this.logger.debug(`[${place.name}] score=${score} level=${level}`);
  }
}
