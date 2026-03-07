import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { User } from '@prisma/client';
import { PlacesService } from './places.service';
import { MapQueryDto, SearchQueryDto, CategoryQueryDto } from './dto/places-query.dto';
import { OptionalJwtAuthGuard } from '../auth/guards/optional-jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';

@ApiTags('places')
@Controller('places')
export class PlacesController {
  constructor(private readonly placesService: PlacesService) {}

  @Get('map')
  @UseGuards(OptionalJwtAuthGuard)
  @ApiOperation({ summary: 'FN-101: 지도 기반 혼잡도 조회' })
  async getMapPlaces(@Query() query: MapQueryDto) {
    const data = await this.placesService.getMapPlaces(query);
    return { success: true, data };
  }

  @Get('search')
  @UseGuards(OptionalJwtAuthGuard)
  @ApiOperation({ summary: 'FN-102: 장소 검색' })
  async searchPlaces(
    @Query() query: SearchQueryDto,
    @CurrentUser() user: User | null,
  ) {
    const data = await this.placesService.searchPlaces(query, user);
    return { success: true, data };
  }

  @Get()
  @UseGuards(OptionalJwtAuthGuard)
  @ApiOperation({ summary: 'FN-104: 카테고리별 탐색' })
  async getCategoryPlaces(
    @Query() query: CategoryQueryDto,
    @CurrentUser() user: User | null,
  ) {
    const data = await this.placesService.getCategoryPlaces(query, user);
    return { success: true, data };
  }

  @Get(':placeId')
  @UseGuards(OptionalJwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'FN-103: 장소 상세 조회' })
  async getPlaceDetail(
    @Param('placeId') placeId: string,
    @CurrentUser() user: User | null,
  ) {
    const data = await this.placesService.getPlaceDetail(placeId, user);
    return { success: true, data };
  }
}
