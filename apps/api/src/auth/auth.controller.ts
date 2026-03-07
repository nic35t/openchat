import {
  Controller,
  Post,
  Body,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { AuthService } from './auth.service';
import { OAuthLoginDto, PhoneLoginDto, SendOtpDto, RefreshTokenDto } from './dto/login.dto';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { User } from '@prisma/client';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'FN-001: OAuth 로그인 (카카오/네이버)' })
  async oauthLogin(@Body() dto: OAuthLoginDto) {
    const data = await this.authService.loginWithOAuth(dto);
    return { success: true, data };
  }

  @Post('login/phone/otp')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'FN-001: 휴대폰 OTP 발송' })
  async sendOtp(@Body() dto: SendOtpDto) {
    const data = await this.authService.sendOtp(dto);
    return { success: true, data };
  }

  @Post('login/phone')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'FN-001: 휴대폰 OTP 인증 로그인' })
  async phoneLogin(@Body() dto: PhoneLoginDto) {
    const data = await this.authService.loginWithPhone(dto);
    return { success: true, data };
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '토큰 갱신' })
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  async refresh(
    @CurrentUser() user: User,
    @Body() dto: RefreshTokenDto,
  ) {
    const data = await this.authService.refreshTokens(user.id, dto.refreshToken);
    return { success: true, data };
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '로그아웃' })
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  async logout(@CurrentUser() user: User) {
    const data = await this.authService.logout(user.id);
    return { success: true, data };
  }
}
