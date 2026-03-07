import {
  Controller,
  Get,
  Put,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { User } from '@prisma/client';
import { UsersService } from './users.service';
import { OnboardingDto } from './dto/onboarding.dto';
import { CreateChildDto, UpdateChildDto } from './dto/child.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@ApiTags('users')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  @ApiOperation({ summary: '내 프로필 조회' })
  async getProfile(@CurrentUser() user: User) {
    const data = await this.usersService.getProfile(user);
    return { success: true, data };
  }

  @Put('onboarding')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'FN-002: 온보딩 완료' })
  async completeOnboarding(
    @CurrentUser() user: User,
    @Body() dto: OnboardingDto,
  ) {
    const data = await this.usersService.completeOnboarding(user, dto);
    return { success: true, data };
  }

  @Get('children')
  @ApiOperation({ summary: 'FN-401: 아이 프로필 목록' })
  async getChildren(@CurrentUser() user: User) {
    const data = await this.usersService.getChildren(user);
    return { success: true, data };
  }

  @Post('children')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'FN-401: 아이 프로필 등록' })
  async createChild(
    @CurrentUser() user: User,
    @Body() dto: CreateChildDto,
  ) {
    const data = await this.usersService.createChild(user, dto);
    return { success: true, data };
  }

  @Patch('children/:childId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'FN-401: 아이 프로필 수정' })
  async updateChild(
    @CurrentUser() user: User,
    @Param('childId') childId: string,
    @Body() dto: UpdateChildDto,
  ) {
    const data = await this.usersService.updateChild(user, childId, dto);
    return { success: true, data };
  }

  @Delete('children/:childId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'FN-401: 아이 프로필 삭제' })
  async deleteChild(
    @CurrentUser() user: User,
    @Param('childId') childId: string,
  ) {
    const data = await this.usersService.deleteChild(user, childId);
    return { success: true, data };
  }
}
