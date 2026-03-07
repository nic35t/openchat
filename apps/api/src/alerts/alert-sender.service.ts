import { Injectable, Logger } from '@nestjs/common';
import { AlertChannel, AlertLogStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { FcmSenderService } from './fcm-sender.service';
import { KakaoSenderService } from './kakao-sender.service';

export interface AlertJobData {
  userId: string;
  alertId: string;
  placeId: string;
  placeName: string;
  currentScore: number;
  channel: AlertChannel;
  estimatedUntil: string | null;
  pushToken: string | null;
  kakaoChannel: boolean;
}

const MAX_ATTEMPTS = 3;

@Injectable()
export class AlertSenderService {
  private readonly logger = new Logger(AlertSenderService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly fcm: FcmSenderService,
    private readonly kakao: KakaoSenderService,
  ) {}

  async send(job: AlertJobData): Promise<void> {
    const title = `🟢 ${job.placeName}이(가) 한가해요!`;
    const body = [
      `현재 혼잡도 ${job.currentScore}/10`,
      job.estimatedUntil ? `예상 지속 ~${job.estimatedUntil}시` : null,
    ]
      .filter(Boolean)
      .join(' │ ');
    const deeplink = `hangaja://place/${job.placeId}`;

    let status: AlertLogStatus = AlertLogStatus.failed;
    let errorMessage: string | undefined;

    // 3회 재시도 (exponential backoff 60s)
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      try {
        let sent = false;

        if (job.channel === AlertChannel.push || job.channel === AlertChannel.both) {
          if (job.pushToken) {
            sent = await this.fcm.send({
              token: job.pushToken,
              title,
              body,
              data: { placeId: job.placeId, deeplink },
            });
          }
        }

        if (job.channel === AlertChannel.kakao || job.channel === AlertChannel.both) {
          if (job.kakaoChannel) {
            const kakaoSent = await this.kakao.send({
              receiverUuid: job.userId,
              templateId: 'hangaja_congestion_alert',
              args: { title, body, deeplink },
            });

            // 카카오 실패 시 FCM 폴백
            if (!kakaoSent && job.pushToken) {
              this.logger.warn(`Kakao failed for alert ${job.alertId}. Falling back to FCM.`);
              sent = await this.fcm.send({ token: job.pushToken, title, body });
              if (sent) status = AlertLogStatus.fallback;
            } else {
              sent = kakaoSent;
            }
          }
        }

        if (sent) {
          if (status !== AlertLogStatus.fallback) status = AlertLogStatus.sent;
          break;
        }

        throw new Error('Send returned false');
      } catch (err) {
        errorMessage = String(err);
        if (attempt < MAX_ATTEMPTS) {
          const delay = attempt * 60000; // 1분, 2분 간격
          this.logger.warn(
            `Alert send attempt ${attempt}/${MAX_ATTEMPTS} failed. Retry in ${delay / 1000}s`,
          );
          await new Promise((r) => setTimeout(r, delay));
        }
      }
    }

    // 결과 alert_logs 기록
    await this.prisma.alertLog.create({
      data: {
        alertId: job.alertId,
        userId: job.userId,
        placeId: job.placeId,
        channel: job.channel,
        status,
        scoreAtSend: job.currentScore,
        errorMessage: status === AlertLogStatus.failed ? errorMessage : null,
      },
    });

    this.logger.log(`Alert ${job.alertId} → ${status}`);
  }
}
