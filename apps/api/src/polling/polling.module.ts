import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { SeoulApiService } from './seoul-api.service';
import { CongestionPollingService } from './congestion-polling.service';

@Module({
  imports: [ScheduleModule.forRoot()],
  providers: [SeoulApiService, CongestionPollingService],
  exports: [SeoulApiService],
})
export class PollingModule {}
