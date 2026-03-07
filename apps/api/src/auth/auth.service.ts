import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import * as bcrypt from 'bcryptjs';
import { AuthProvider, User } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { OAuthLoginDto, PhoneLoginDto, LoginProvider, SendOtpDto } from './dto/login.dto';

interface KakaoUserInfo {
  id: number;
  kakao_account?: {
    email?: string;
    profile?: {
      nickname?: string;
    };
  };
}

interface NaverUserInfo {
  resultcode: string;
  response: {
    id: string;
    email?: string;
    name?: string;
  };
}

interface OtpStore {
  [phone: string]: { otp: string; expiresAt: number };
}

// In-memory OTP store (use Redis in production)
const otpStore: OtpStore = {};

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  private generateTokens(user: User) {
    const payload = { sub: user.id, email: user.email, phone: user.phone };
    const accessToken = this.jwtService.sign(payload, {
      secret: this.configService.get<string>('JWT_SECRET'),
      expiresIn: this.configService.get<string>('JWT_EXPIRES_IN') ?? '1h',
    });
    const refreshToken = this.jwtService.sign(payload, {
      secret: this.configService.get<string>('JWT_SECRET'),
      expiresIn: this.configService.get<string>('JWT_REFRESH_EXPIRES_IN') ?? '30d',
    });
    return { accessToken, refreshToken };
  }

  private async upsertOAuthUser(
    provider: AuthProvider,
    providerId: string,
    email?: string,
  ): Promise<User> {
    const existing = await this.prisma.user.findFirst({
      where: { authProvider: provider, providerId },
    });

    if (existing) {
      return existing;
    }

    return this.prisma.user.create({
      data: {
        authProvider: provider,
        providerId,
        email,
      },
    });
  }

  async loginWithOAuth(dto: OAuthLoginDto) {
    let user: User;

    if (dto.provider === LoginProvider.KAKAO) {
      user = await this.loginWithKakao(dto.accessToken);
    } else if (dto.provider === LoginProvider.NAVER) {
      user = await this.loginWithNaver(dto.accessToken);
    } else {
      throw new BadRequestException('Invalid OAuth provider');
    }

    const tokens = this.generateTokens(user);
    await this.prisma.user.update({
      where: { id: user.id },
      data: { refreshToken: await bcrypt.hash(tokens.refreshToken, 10) },
    });

    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      userId: user.id,
      isNewUser: !user.onboardingDone,
    };
  }

  private async loginWithKakao(accessToken: string): Promise<User> {
    try {
      const { data } = await axios.get<KakaoUserInfo>(
        'https://kapi.kakao.com/v2/user/me',
        { headers: { Authorization: `Bearer ${accessToken}` } },
      );
      return this.upsertOAuthUser(
        AuthProvider.kakao,
        String(data.id),
        data.kakao_account?.email,
      );
    } catch {
      throw new UnauthorizedException('Invalid Kakao access token');
    }
  }

  private async loginWithNaver(accessToken: string): Promise<User> {
    try {
      const { data } = await axios.get<NaverUserInfo>(
        'https://openapi.naver.com/v1/nid/me',
        { headers: { Authorization: `Bearer ${accessToken}` } },
      );
      return this.upsertOAuthUser(
        AuthProvider.naver,
        data.response.id,
        data.response.email,
      );
    } catch {
      throw new UnauthorizedException('Invalid Naver access token');
    }
  }

  async sendOtp(dto: SendOtpDto): Promise<{ message: string }> {
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = Date.now() + 5 * 60 * 1000; // 5 minutes
    otpStore[dto.phone] = { otp, expiresAt };

    // In production: send via Twilio/Solapi SMS
    // For now, log to console (dev mode)
    console.log(`[OTP] ${dto.phone}: ${otp}`);

    return { message: 'OTP sent successfully' };
  }

  async loginWithPhone(dto: PhoneLoginDto) {
    const record = otpStore[dto.phone];
    if (!record || record.expiresAt < Date.now()) {
      throw new UnauthorizedException('OTP expired or not found');
    }
    if (record.otp !== dto.otp) {
      throw new UnauthorizedException('Invalid OTP');
    }

    delete otpStore[dto.phone];

    let user = await this.prisma.user.findUnique({ where: { phone: dto.phone } });
    if (!user) {
      user = await this.prisma.user.create({
        data: { authProvider: AuthProvider.phone, phone: dto.phone },
      });
    }

    const tokens = this.generateTokens(user);
    await this.prisma.user.update({
      where: { id: user.id },
      data: { refreshToken: await bcrypt.hash(tokens.refreshToken, 10) },
    });

    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      userId: user.id,
      isNewUser: !user.onboardingDone,
    };
  }

  async refreshTokens(userId: string, refreshToken: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user?.refreshToken) {
      throw new UnauthorizedException('Access denied');
    }

    const isValid = await bcrypt.compare(refreshToken, user.refreshToken);
    if (!isValid) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    const tokens = this.generateTokens(user);
    await this.prisma.user.update({
      where: { id: user.id },
      data: { refreshToken: await bcrypt.hash(tokens.refreshToken, 10) },
    });

    return tokens;
  }

  async logout(userId: string) {
    await this.prisma.user.update({
      where: { id: userId },
      data: { refreshToken: null },
    });
    return { message: 'Logged out successfully' };
  }
}
