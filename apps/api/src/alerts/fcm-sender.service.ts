import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';

export interface FcmPayload {
  token: string;
  title: string;
  body: string;
  data?: Record<string, string>;
}

@Injectable()
export class FcmSenderService {
  private readonly logger = new Logger(FcmSenderService.name);

  constructor(private readonly configService: ConfigService) {}

  async send(payload: FcmPayload): Promise<boolean> {
    const projectId = this.configService.get<string>('FIREBASE_PROJECT_ID');
    if (!projectId) {
      this.logger.warn('FIREBASE_PROJECT_ID not configured. Skipping FCM.');
      return false;
    }

    try {
      // In production: use firebase-admin SDK with service account credentials
      // Here we use the HTTP v1 API as a placeholder
      this.logger.log(
        `[FCM] Sending to token=${payload.token.slice(0, 10)}... title="${payload.title}"`,
      );

      // Simulate success in dev mode (no real credentials)
      if (this.configService.get<string>('NODE_ENV') !== 'production') {
        this.logger.debug(`[FCM DEV] ${payload.title}: ${payload.body}`);
        return true;
      }

      // Production: real FCM call
      await axios.post(
        `https://fcm.googleapis.com/v1/projects/${projectId}/messages:send`,
        {
          message: {
            token: payload.token,
            notification: { title: payload.title, body: payload.body },
            data: payload.data ?? {},
          },
        },
        { headers: { Authorization: `Bearer ${await this.getAccessToken()}` } },
      );
      return true;
    } catch (err) {
      const msg = String(err);
      if (msg.includes('UNREGISTERED')) {
        this.logger.warn(`FCM token unregistered: ${payload.token.slice(0, 10)}...`);
        // In production: delete token from DB
      }
      this.logger.error(`FCM send failed: ${msg}`);
      return false;
    }
  }

  private async getAccessToken(): Promise<string> {
    // In production: use google-auth-library with service account
    return 'FIREBASE_ACCESS_TOKEN_PLACEHOLDER';
  }
}
