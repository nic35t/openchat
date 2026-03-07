import { Injectable, Logger } from '@nestjs/common';
import { AlertLogStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { FcmSenderService } from './fcm-sender.service';

export interface AlertJobData {
  userId: string;
  alertId: string;
  placeId: string;
  placeName: string;
  currentScore: number;
  pushToken: string | null;
  estimatedUntil: string | null;
}

const MAX_ATTEMPTS = 3;

@Injectable()
export class AlertSenderService {
  private readonly logger = new Logger(AlertSenderService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly fcm: FcmSenderService,
  ) {}

  async send(job: AlertJobData): Promise<void> {
    const title = `🟢 ${job.placeName}이(가) 한가해요!`;
    const body = [
      `현재 혼잡도 ${job.currentScore}/10`,
      job.estimatedUntil ? `예상 지속 ~${job.estimatedUntil}시` : null,
    ]
      .filter(Boolean)
      .join(' │ ');

    let status: AlertLogStatus = AlertLogStatus.failed;
    let errorMessage: string | undefined;

    if (!job.pushToken) {
      this.logger.warn(`No push token for alert ${job.alertId}. Skipping.`);
      await this.prisma.alertLog.create({
        data: {
          alertId: job.alertId,
          userId: job.userId,
          placeId: job.placeId,
          channel: 'push',
          status: AlertLogStatus.failed,
          scoreAtSend: job.currentScore,
          errorMessage: 'No push token',
        },
      });
      return;
    }

    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      try {
        const sent = await this.fcm.send({
          token: job.pushToken,
          title,
          body,
          data: { placeId: job.placeId, deeplink: `hangaja://place/${job.placeId}` },
        });

        if (sent) {
          status = AlertLogStatus.sent;
          break;
        }
        throw new Error('FCM returned false');
      } catch (err) {
        errorMessage = String(err);
        if (attempt < MAX_ATTEMPTS) {
          const delay = attempt * 60000;
          this.logger.warn(`Alert send attempt ${attempt}/${MAX_ATTEMPTS} failed. Retry in ${delay / 1000}s`);
          await new Promise((r) => setTimeout(r, delay));
        }
      }
    }

    await this.prisma.alertLog.create({
      data: {
        alertId: job.alertId,
        userId: job.userId,
        placeId: job.placeId,
        channel: 'push',
        status,
        scoreAtSend: job.currentScore,
        errorMessage: status === AlertLogStatus.failed ? errorMessage : null,
      },
    });

    this.logger.log(`Alert ${job.alertId} → ${status}`);
  }
}
