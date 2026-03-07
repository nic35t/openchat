import { Module } from '@nestjs/common';
import { AlertsController } from './alerts.controller';
import { AlertsService } from './alerts.service';
import { AlertTriggerService } from './alert-trigger.service';
import { AlertSenderService } from './alert-sender.service';
import { FcmSenderService } from './fcm-sender.service';
import { KakaoSenderService } from './kakao-sender.service';

@Module({
  controllers: [AlertsController],
  providers: [
    AlertsService,
    AlertTriggerService,
    AlertSenderService,
    FcmSenderService,
    KakaoSenderService,
  ],
})
export class AlertsModule {}
