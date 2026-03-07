import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';

export interface KakaoAlertPayload {
  receiverUuid: string; // Kakao user UUID
  templateId: string;
  args: Record<string, string>;
}

@Injectable()
export class KakaoSenderService {
  private readonly logger = new Logger(KakaoSenderService.name);

  constructor(private readonly configService: ConfigService) {}

  async send(payload: KakaoAlertPayload): Promise<boolean> {
    const adminKey = this.configService.get<string>('KAKAO_ADMIN_KEY');
    if (!adminKey) {
      this.logger.warn('KAKAO_ADMIN_KEY not configured. Skipping Kakao send.');
      return false;
    }

    // 발송 제한: 카카오 알림톡 1통/15초/사용자
    try {
      if (this.configService.get<string>('NODE_ENV') !== 'production') {
        this.logger.debug(
          `[KAKAO DEV] Sending to ${payload.receiverUuid}: ${JSON.stringify(payload.args)}`,
        );
        return true;
      }

      await axios.post(
        'https://kapi.kakao.com/v2/api/talk/memo/default/send',
        {
          template_object: {
            object_type: 'text',
            text: payload.args['body'] ?? '',
            link: { web_url: '', mobile_web_url: '' },
          },
        },
        {
          headers: {
            Authorization: `KakaoAK ${adminKey}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
        },
      );
      return true;
    } catch (err) {
      this.logger.error(`Kakao send failed: ${String(err)}`);
      return false;
    }
  }
}
