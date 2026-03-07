import { IsString, IsEnum, IsOptional, IsNumberString, Length } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export enum LoginProvider {
  KAKAO = 'kakao',
  NAVER = 'naver',
  PHONE = 'phone',
}

export class OAuthLoginDto {
  @ApiProperty({ enum: LoginProvider })
  @IsEnum(LoginProvider)
  provider!: LoginProvider;

  @ApiProperty({ description: 'OAuth access token from provider' })
  @IsString()
  accessToken!: string;
}

export class PhoneLoginDto {
  @ApiProperty({ example: '01012345678' })
  @IsString()
  @Length(10, 11)
  phone!: string;

  @ApiProperty({ example: '123456' })
  @IsString()
  @Length(6, 6)
  otp!: string;
}

export class SendOtpDto {
  @ApiProperty({ example: '01012345678' })
  @IsString()
  @Length(10, 11)
  phone!: string;
}

export class RefreshTokenDto {
  @ApiProperty()
  @IsString()
  refreshToken!: string;
}
