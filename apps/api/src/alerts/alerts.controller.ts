import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { User } from '@prisma/client';
import { AlertsService } from './alerts.service';
import { CreateAlertDto, UpdateAlertDto } from './dto/alert.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@ApiTags('alerts')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('alerts')
export class AlertsController {
  constructor(private readonly alertsService: AlertsService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'FN-201: 알림 등록' })
  async createAlert(@CurrentUser() user: User, @Body() dto: CreateAlertDto) {
    const data = await this.alertsService.createAlert(user, dto);
    return { success: true, data };
  }

  @Get()
  @ApiOperation({ summary: 'FN-204: 등록된 알림 목록' })
  async getAlerts(@CurrentUser() user: User) {
    const data = await this.alertsService.getAlerts(user);
    return { success: true, data };
  }

  @Get('history')
  @ApiOperation({ summary: 'FN-204: 알림 히스토리 (S-401)' })
  async getAlertHistory(@CurrentUser() user: User) {
    const data = await this.alertsService.getAlertHistory(user);
    return { success: true, data };
  }

  @Patch(':alertId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'FN-204: 알림 수정 (ON/OFF, 설정)' })
  async updateAlert(
    @CurrentUser() user: User,
    @Param('alertId') alertId: string,
    @Body() dto: UpdateAlertDto,
  ) {
    const data = await this.alertsService.updateAlert(user, alertId, dto);
    return { success: true, data };
  }

  @Delete(':alertId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'FN-204: 알림 삭제' })
  async deleteAlert(@CurrentUser() user: User, @Param('alertId') alertId: string) {
    const data = await this.alertsService.deleteAlert(user, alertId);
    return { success: true, data };
  }
}
