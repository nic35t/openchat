import { IsOptional, IsEnum, IsNumber, IsString, Min, Max, MinLength, IsArray } from 'class-validator';
import { Type, Transform } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PlaceCategory } from '@prisma/client';

export enum PlaceSort {
  SCORE_ASC = 'score_asc',
  DISTANCE_ASC = 'distance_asc',
  NAME_ASC = 'name_asc',
}

export class MapQueryDto {
  @ApiPropertyOptional({ example: 37.5 })
  @IsNumber()
  @Type(() => Number)
  swLat!: number;

  @ApiPropertyOptional({ example: 126.9 })
  @IsNumber()
  @Type(() => Number)
  swLng!: number;

  @ApiPropertyOptional({ example: 37.6 })
  @IsNumber()
  @Type(() => Number)
  neLat!: number;

  @ApiPropertyOptional({ example: 127.1 })
  @IsNumber()
  @Type(() => Number)
  neLng!: number;

  @ApiPropertyOptional({ isArray: true, enum: PlaceCategory })
  @IsOptional()
  @Transform(({ value }: { value: string | string[] }) =>
    Array.isArray(value) ? value : value ? value.split(',') : [],
  )
  @IsEnum(PlaceCategory, { each: true })
  categories?: PlaceCategory[];
}

export class SearchQueryDto {
  @ApiPropertyOptional({ example: '경복궁', minLength: 2 })
  @IsString()
  @MinLength(2)
  q!: string;

  @ApiPropertyOptional({ isArray: true, enum: PlaceCategory })
  @IsOptional()
  @Transform(({ value }: { value: string | string[] }) =>
    Array.isArray(value) ? value : value ? value.split(',') : [],
  )
  @IsEnum(PlaceCategory, { each: true })
  categories?: PlaceCategory[];

  @ApiPropertyOptional({ enum: PlaceSort, default: PlaceSort.SCORE_ASC })
  @IsOptional()
  @IsEnum(PlaceSort)
  sort?: PlaceSort = PlaceSort.SCORE_ASC;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Type(() => Number)
  page?: number = 1;

  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(100)
  @Type(() => Number)
  limit?: number = 20;
}

export class CategoryQueryDto {
  @ApiPropertyOptional({ enum: PlaceCategory })
  @IsOptional()
  @IsEnum(PlaceCategory)
  category?: PlaceCategory;

  @ApiPropertyOptional({ enum: PlaceSort, default: PlaceSort.SCORE_ASC })
  @IsOptional()
  @IsEnum(PlaceSort)
  sort?: PlaceSort = PlaceSort.SCORE_ASC;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Type(() => Number)
  page?: number = 1;

  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(100)
  @Type(() => Number)
  limit?: number = 20;
}
