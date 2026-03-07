import {
  IsString,
  IsEnum,
  IsOptional,
  IsBoolean,
  IsInt,
  Min,
  Max,
  Matches,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AlertChannel } from '@prisma/client';

export class CreateAlertDto {
  @ApiProperty({ example: 'POI_GYEONGBOK' })
  @IsString()
  placeId!: string;

  @ApiPropertyOptional({ example: 3, minimum: 1, maximum: 5 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5)
  threshold?: number = 3;

  @ApiPropertyOptional({ enum: AlertChannel, default: 'push' })
  @IsOptional()
  @IsEnum(AlertChannel)
  channel?: AlertChannel = AlertChannel.push;

  @ApiPropertyOptional({ example: '08:00' })
  @IsOptional()
  @Matches(/^\d{2}:\d{2}$/)
  activeFrom?: string = '08:00';

  @ApiPropertyOptional({ example: '20:00' })
  @IsOptional()
  @Matches(/^\d{2}:\d{2}$/)
  activeUntil?: string = '20:00';
}

export class UpdateAlertDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ minimum: 1, maximum: 5 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5)
  threshold?: number;

  @ApiPropertyOptional({ enum: AlertChannel })
  @IsOptional()
  @IsEnum(AlertChannel)
  channel?: AlertChannel;

  @ApiPropertyOptional({ example: '08:00' })
  @IsOptional()
  @Matches(/^\d{2}:\d{2}$/)
  activeFrom?: string;

  @ApiPropertyOptional({ example: '20:00' })
  @IsOptional()
  @Matches(/^\d{2}:\d{2}$/)
  activeUntil?: string;
}
