import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosError } from 'axios';

interface SkPuzzleResponse {
  result?: {
    congestionLevel?: number;
  };
}

export interface SkCongestionResult {
  poiId: string;
  score: number;
}

@Injectable()
export class SkPuzzleService {
  private readonly logger = new Logger(SkPuzzleService.name);
  private readonly baseUrl = 'https://apis.openapi.sk.com/puzzle/congestion/rltm/poi';

  constructor(private readonly configService: ConfigService) {}

  async fetchCongestion(poiId: string): Promise<SkCongestionResult | null> {
    const appKey = this.configService.get<string>('SK_PUZZLE_APP_KEY');
    if (!appKey) {
      this.logger.warn('SK_PUZZLE_APP_KEY not configured');
      return null;
    }

    try {
      const { data } = await axios.get<SkPuzzleResponse>(
        `${this.baseUrl}/${poiId}`,
        {
          headers: { appKey },
          timeout: 10000,
        },
      );

      const score = data?.result?.congestionLevel ?? 5;
      return { poiId, score };
    } catch (err) {
      const axiosErr = err as AxiosError;
      if (axiosErr.response?.status === 429) {
        this.logger.warn(`SK Puzzle rate limited for ${poiId}. Retrying in 30s...`);
        await new Promise((r) => setTimeout(r, 30000));
        return this.fetchCongestion(poiId);
      }
      if (axiosErr.response?.status === 401) {
        this.logger.error('SK Puzzle API key is invalid. Please renew.');
      }
      this.logger.warn(`SK Puzzle fetch failed for ${poiId}: ${String(err)}`);
      return null;
    }
  }
}
