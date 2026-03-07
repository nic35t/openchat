import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { User } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { OnboardingDto } from './dto/onboarding.dto';
import { CreateChildDto, UpdateChildDto } from './dto/child.dto';

const MAX_CHILDREN = 5;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  // FN-002: 온보딩
  async completeOnboarding(user: User, dto: OnboardingDto) {
    const updated = await this.prisma.user.update({
      where: { id: user.id },
      data: {
        homeAddress: dto.homeAddress,
        homeLat: dto.homeLat,
        homeLng: dto.homeLng,
        interests: dto.interests ?? [],
        alertChannel: dto.alertChannel,
        onboardingDone: true,
      },
    });

    // 아이 연령대가 있으면 함께 저장
    if (dto.childAgeGroups && dto.childAgeGroups.length > 0) {
      // 온보딩에서 제공된 연령대로 자녀 레코드 생성
      const existingCount = await this.prisma.child.count({
        where: { userId: user.id },
      });
      const toCreate = dto.childAgeGroups.slice(0, MAX_CHILDREN - existingCount);
      await this.prisma.child.createMany({
        data: toCreate.map((ageGroup) => ({
          userId: user.id,
          ageGroup,
        })),
      });
    }

    return {
      userId: updated.id,
      onboardingDone: updated.onboardingDone,
    };
  }

  // FN-401: 아이 프로필 생성
  async createChild(user: User, dto: CreateChildDto) {
    const count = await this.prisma.child.count({ where: { userId: user.id } });
    if (count >= MAX_CHILDREN) {
      throw new BadRequestException(`Maximum ${MAX_CHILDREN} children allowed`);
    }

    const child = await this.prisma.child.create({
      data: {
        userId: user.id,
        name: dto.name,
        ageGroup: dto.ageGroup,
        needsStroller: dto.needsStroller ?? false,
      },
    });

    return child;
  }

  // FN-401: 아이 프로필 목록
  async getChildren(user: User) {
    return this.prisma.child.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: 'asc' },
    });
  }

  // FN-401: 아이 프로필 수정
  async updateChild(user: User, childId: string, dto: UpdateChildDto) {
    const child = await this.prisma.child.findUnique({ where: { id: childId } });
    if (!child) {
      throw new NotFoundException('Child not found');
    }
    if (child.userId !== user.id) {
      throw new ForbiddenException('Access denied');
    }

    return this.prisma.child.update({
      where: { id: childId },
      data: {
        name: dto.name,
        ageGroup: dto.ageGroup,
        needsStroller: dto.needsStroller,
      },
    });
  }

  // FN-401: 아이 프로필 삭제
  async deleteChild(user: User, childId: string) {
    const child = await this.prisma.child.findUnique({ where: { id: childId } });
    if (!child) {
      throw new NotFoundException('Child not found');
    }
    if (child.userId !== user.id) {
      throw new ForbiddenException('Access denied');
    }

    await this.prisma.child.delete({ where: { id: childId } });
    return { message: 'Child profile deleted' };
  }

  async getProfile(user: User) {
    const profile = await this.prisma.user.findUnique({
      where: { id: user.id },
      include: { children: true },
    });
    if (!profile) return null;
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { refreshToken: _omit, ...safeProfile } = profile;
    return safeProfile;
  }
}
