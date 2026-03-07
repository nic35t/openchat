import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { SeoulApiService } from './seoul-api.service';
import { SkPuzzleService } from './sk-puzzle.service';
import { CongestionPollingService } from './congestion-polling.service';

@Module({
  imports: [ScheduleModule.forRoot()],
  providers: [SeoulApiService, SkPuzzleService, CongestionPollingService],
  exports: [SeoulApiService, SkPuzzleService],
})
export class PollingModule {}
