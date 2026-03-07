import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import { parseStringPromise } from 'xml2js';

interface SeoulCityDataArea {
  AREA_NM?: string[];
  AREA_CONGEST_LVL?: string[];
  AREA_CONGEST_MSG?: string[];
  FCST_PPLTN?: Array<{
    FCST_TIME?: string[];
    FCST_CONGEST_LVL?: string[];
  }>;
}

interface SeoulApiResponse {
  SeoulRtd?: {
    RESULT?: Array<{
      CODE?: string[];
      MESSAGE?: string[];
    }>;
    row?: SeoulCityDataArea[];
  };
}

const CONGEST_LEVEL_MAP: Record<string, number> = {
  '여유': 2,
  '보통': 5,
  '약간붐빔': 7,
  '붐빔': 9,
};

export interface SeoulCongestionResult {
  areaName: string;
  score: number;
  level: string;
  message: string;
  forecast: Array<{ time: string; score: number }>;
}

@Injectable()
export class SeoulApiService {
  private readonly logger = new Logger(SeoulApiService.name);
  private readonly baseUrl = 'http://openapi.seoul.go.kr:8088';

  constructor(private readonly configService: ConfigService) {}

  async fetchCongestion(areaNm: string): Promise<SeoulCongestionResult | null> {
    const apiKey = this.configService.get<string>('SEOUL_API_KEY');
    if (!apiKey) {
      this.logger.warn('SEOUL_API_KEY not configured');
      return null;
    }

    const url = `${this.baseUrl}/${apiKey}/xml/citydata/1/5/${encodeURIComponent(areaNm)}`;

    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const { data } = await axios.get<string>(url, { timeout: 10000 });
        const parsed = await parseStringPromise(data) as SeoulApiResponse;

        const row = parsed?.SeoulRtd?.row?.[0];
        if (!row) return null;

        const congLvl = row.AREA_CONGEST_LVL?.[0] ?? '보통';
        const score = CONGEST_LEVEL_MAP[congLvl] ?? 5;
        const message = row.AREA_CONGEST_MSG?.[0] ?? '';

        const forecast = (row.FCST_PPLTN ?? []).map((f) => ({
          time: f.FCST_TIME?.[0] ?? '',
          score: CONGEST_LEVEL_MAP[f.FCST_CONGEST_LVL?.[0] ?? '보통'] ?? 5,
        }));

        return {
          areaName: areaNm,
          score,
          level: congLvl,
          message,
          forecast,
        };
      } catch (err) {
        const backoff = attempt * 2000;
        this.logger.warn(
          `Seoul API fetch failed for ${areaNm} (attempt ${attempt}/3): ${String(err)}. Retry in ${backoff}ms`,
        );
        if (attempt < 3) await new Promise((r) => setTimeout(r, backoff));
      }
    }

    return null;
  }
}
