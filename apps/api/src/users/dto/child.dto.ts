import { IsEnum, IsOptional, IsString, IsBoolean, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { AgeGroup } from '@prisma/client';

export class CreateChildDto {
  @ApiPropertyOptional({ example: '민준' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  name?: string;

  @ApiProperty({ enum: AgeGroup })
  @IsEnum(AgeGroup)
  ageGroup!: AgeGroup;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  needsStroller?: boolean;
}

export class UpdateChildDto {
  @ApiPropertyOptional({ example: '민준' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  name?: string;

  @ApiPropertyOptional({ enum: AgeGroup })
  @IsOptional()
  @IsEnum(AgeGroup)
  ageGroup?: AgeGroup;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  needsStroller?: boolean;
}
