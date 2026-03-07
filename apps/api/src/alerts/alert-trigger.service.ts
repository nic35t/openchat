import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import dayjs from 'dayjs';
import timezone from 'dayjs/plugin/timezone';
import utc from 'dayjs/plugin/utc';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../common/redis/redis.service';
import { AlertSenderService } from './alert-sender.service';

dayjs.extend(utc);
dayjs.extend(timezone);

const DAILY_ALERT_LIMIT = 5;
const COOLDOWN_TTL = 7200; // 2h
const DAILY_COUNT_TTL = 86400; // 24h

@Injectable()
export class AlertTriggerService {
  private readonly logger = new Logger(AlertTriggerService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly sender: AlertSenderService,
  ) {}

  @Cron('*/5 * * * *')
  async execute() {
    this.logger.debug('Alert trigger engine running...');

    const activeAlerts = await this.prisma.alert.findMany({
      where: { isActive: true },
      include: {
        place: { select: { name: true } },
        user: { select: { pushToken: true, kakaoChannel: true } },
      },
    });

    const today = dayjs().tz('Asia/Seoul').format('YYYYMMDD');
    const nowTime = dayjs().tz('Asia/Seoul').format('HH:mm');

    let triggered = 0;

    for (const alert of activeAlerts) {
      try {
        // 조건 1: 현재 혼잡도 <= 임계값
        const congestion = await this.redis.hGetAll(`congestion:${alert.placeId}`);
        const score = Number(congestion['score'] ?? 99);
        if (score > alert.threshold) continue;

        // 조건 2: 최근 3회(15분) 연속 임계값 이하
        const historyRaw = await this.redis.lRange(
          `congestion:history:${alert.placeId}:${today}`,
          -3,
          -1,
        );
        if (historyRaw.length < 3) continue;

        const allBelow = historyRaw.every((h) => {
          try {
            const entry = JSON.parse(h) as { score: number };
            return entry.score <= alert.threshold;
          } catch {
            return false;
          }
        });
        if (!allBelow) continue;

        // 조건 3: 쿨다운 2시간 경과
        if (await this.redis.exists(`alert:cooldown:${alert.id}`)) continue;

        // 조건 4: 현재시각 ∈ 활성시간대
        if (nowTime < alert.activeFrom || nowTime > alert.activeUntil) continue;

        // 조건 5: 금일 발송 < 5건
        const dailyCountKey = `daily:alert_count:${alert.userId}:${today}`;
        const dailyCount = Number((await this.redis.get(dailyCountKey)) ?? '0');
        if (dailyCount >= DAILY_ALERT_LIMIT) continue;

        // 예측 기반 한가함 지속 시간 추정
        let estimatedUntil: string | null = null;
        const forecastJson = congestion['forecastJson'];
        if (forecastJson) {
          try {
            const forecast = JSON.parse(forecastJson) as Array<{
              time: string;
              score: number;
            }>;
            const lastRelaxed = forecast
              .filter((f) => f.score <= alert.threshold)
              .pop();
            if (lastRelaxed) {
              estimatedUntil = dayjs(lastRelaxed.time).format('HH');
            }
          } catch {
            // ignore
          }
        }

        // 발송 큐에 추가 (동기 처리 - 실제 운영에서는 Bull Queue 사용)
        void this.sender
          .send({
            userId: alert.userId,
            alertId: alert.id,
            placeId: alert.placeId,
            placeName: alert.place.name,
            currentScore: score,
            channel: alert.channel,
            estimatedUntil,
            pushToken: alert.user.pushToken,
            kakaoChannel: alert.user.kakaoChannel,
          })
          .catch((err) => this.logger.error(`Sender error for alert ${alert.id}: ${String(err)}`));

        // 쿨다운 설정
        await this.redis.set(`alert:cooldown:${alert.id}`, '1', COOLDOWN_TTL);

        // 일일 발송 카운트 증가
        const newCount = dailyCount + 1;
        await this.redis.set(dailyCountKey, String(newCount), DAILY_COUNT_TTL);

        triggered++;
        this.logger.log(
          `Triggered alert ${alert.id} for place ${alert.placeId} (score=${score})`,
        );
      } catch (err) {
        this.logger.error(`Error processing alert ${alert.id}: ${String(err)}`);
      }
    }

    if (triggered > 0) {
      this.logger.log(`Triggered ${triggered} alerts.`);
    }
  }
}
