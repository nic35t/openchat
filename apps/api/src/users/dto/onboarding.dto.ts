import {
  IsArray,
  IsEnum,
  IsOptional,
  IsString,
  IsNumber,
  IsLatitude,
  IsLongitude,
  ArrayMinSize,
} from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { AgeGroup, PlaceCategory, AlertChannel } from '@prisma/client';

export class OnboardingDto {
  @ApiPropertyOptional({ isArray: true, enum: AgeGroup })
  @IsOptional()
  @IsArray()
  @IsEnum(AgeGroup, { each: true })
  childAgeGroups?: AgeGroup[];

  @ApiPropertyOptional({ example: '서울시 강남구' })
  @IsOptional()
  @IsString()
  homeAddress?: string;

  @ApiPropertyOptional({ example: 37.5665 })
  @IsOptional()
  @IsNumber()
  homeLat?: number;

  @ApiPropertyOptional({ example: 126.9780 })
  @IsOptional()
  @IsNumber()
  homeLng?: number;

  @ApiPropertyOptional({ isArray: true, enum: PlaceCategory })
  @IsOptional()
  @IsArray()
  @IsEnum(PlaceCategory, { each: true })
  interests?: PlaceCategory[];

  @ApiPropertyOptional({ enum: AlertChannel })
  @IsOptional()
  @IsEnum(AlertChannel)
  alertChannel?: AlertChannel;
}
