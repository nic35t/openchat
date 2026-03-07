import {
  Injectable,
  NotFoundException,
  ConflictException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { User, PlanType } from '@prisma/client';
import dayjs from 'dayjs';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAlertDto, UpdateAlertDto } from './dto/alert.dto';

const FREE_ALERT_LIMIT = 3;

@Injectable()
export class AlertsService {
  constructor(private readonly prisma: PrismaService) {}

  // FN-201: 알림 등록
  async createAlert(user: User, dto: CreateAlertDto) {
    // 장소 존재 확인
    const place = await this.prisma.place.findUnique({ where: { id: dto.placeId } });
    if (!place) throw new NotFoundException('Place not found');

    // 중복 확인 (동일 장소)
    const existing = await this.prisma.alert.findUnique({
      where: { userId_placeId: { userId: user.id, placeId: dto.placeId } },
    });
    if (existing) throw new ConflictException('Alert already exists for this place');

    // Free 플랜 최대 3개
    if (user.plan === PlanType.free) {
      const count = await this.prisma.alert.count({ where: { userId: user.id } });
      if (count >= FREE_ALERT_LIMIT) {
        throw new BadRequestException(`Free plan allows maximum ${FREE_ALERT_LIMIT} alerts`);
      }
    }

    const alert = await this.prisma.alert.create({
      data: {
        userId: user.id,
        placeId: dto.placeId,
        threshold: dto.threshold ?? 3,
        channel: dto.channel ?? 'push',
        activeFrom: dto.activeFrom ?? '08:00',
        activeUntil: dto.activeUntil ?? '20:00',
      },
      include: { place: true },
    });

    // 예상 다음 알림 시간 추정 (단순화: 지금 + 15분)
    const estimatedNextAlert = dayjs().add(15, 'minute').toISOString();

    return {
      alertId: alert.id,
      placeId: alert.placeId,
      placeName: alert.place.name,
      threshold: alert.threshold,
      channel: alert.channel,
      activeFrom: alert.activeFrom,
      activeUntil: alert.activeUntil,
      estimatedNextAlert,
    };
  }

  // 알림 목록 조회
  async getAlerts(user: User) {
    return this.prisma.alert.findMany({
      where: { userId: user.id },
      include: { place: { select: { name: true, category: true, thumbnailUrl: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  // 알림 히스토리
  async getAlertHistory(user: User, limit = 50) {
    return this.prisma.alertLog.findMany({
      where: { userId: user.id },
      orderBy: { sentAt: 'desc' },
      take: limit,
    });
  }

  // FN-204: 알림 수정 (ON/OFF, 설정 변경)
  async updateAlert(user: User, alertId: string, dto: UpdateAlertDto) {
    const alert = await this.prisma.alert.findUnique({ where: { id: alertId } });
    if (!alert) throw new NotFoundException('Alert not found');
    if (alert.userId !== user.id) throw new ForbiddenException('Access denied');

    return this.prisma.alert.update({
      where: { id: alertId },
      data: {
        isActive: dto.isActive,
        threshold: dto.threshold,
        channel: dto.channel,
        activeFrom: dto.activeFrom,
        activeUntil: dto.activeUntil,
      },
    });
  }

  // FN-204: 알림 삭제
  async deleteAlert(user: User, alertId: string) {
    const alert = await this.prisma.alert.findUnique({ where: { id: alertId } });
    if (!alert) throw new NotFoundException('Alert not found');
    if (alert.userId !== user.id) throw new ForbiddenException('Access denied');

    await this.prisma.alert.delete({ where: { id: alertId } });
    return { message: 'Alert deleted' };
  }
}
