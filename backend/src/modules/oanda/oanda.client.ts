import type { OandaGranularity } from '@charting/shared';
import { env, oandaConfigured } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import { AppError } from '../../middleware/errorHandler.js';
import type { OandaRawCandle, OandaRawInstrument } from './oanda.mapper.js';

interface OandaInstrumentsApiResponse {
  instruments: OandaRawInstrument[];
}

interface OandaCandlesApiResponse {
  instrument: string;
  granularity: string;
  candles: OandaRawCandle[];
}

export interface FetchCandlesParams {
  instrument: string;
  granularity: OandaGranularity;
  count: number;
  to?: number;
}

class OandaRestClient {
  private getHeaders(): Record<string, string> {
    if (!oandaConfigured) {
      throw new AppError(
        'OANDA credentials are not configured on the server',
        503,
        'OANDA_NOT_CONFIGURED',
      );
    }

    return {
      Authorization: `Bearer ${env.oandaApiToken}`,
      'Content-Type': 'application/json',
      'Accept-Datetime-Format': 'UNIX',
    };
  }

  public async getAccountInstruments(): Promise<OandaRawInstrument[]> {
    const url = `${env.oandaRestBaseUrl}/v3/accounts/${encodeURIComponent(
      env.oandaAccountId,
    )}/instruments`;

    const response = await fetch(url, {
      method: 'GET',
      headers: this.getHeaders(),
    });

    if (!response.ok) {
      const body = await response.text();
      logger.error(
        { status: response.status, body },
        'OANDA getAccountInstruments failed',
      );
      throw new AppError(
        `OANDA API error (${response.status}) while fetching instruments`,
        response.status >= 500 ? 502 : response.status,
        'OANDA_API_ERROR',
      );
    }

    const data = (await response.json()) as OandaInstrumentsApiResponse;
    return data.instruments ?? [];
  }

  public async getCandles(params: FetchCandlesParams): Promise<OandaRawCandle[]> {
    const search = new URLSearchParams({
      price: 'M',
      granularity: params.granularity,
      count: String(Math.min(5000, Math.max(1, params.count))),
    });

    if (params.to !== undefined) {
      search.set('to', String(params.to));
    }

    const url = `${env.oandaRestBaseUrl}/v3/instruments/${encodeURIComponent(
      params.instrument,
    )}/candles?${search.toString()}`;

    const response = await fetch(url, {
      method: 'GET',
      headers: this.getHeaders(),
    });

    if (!response.ok) {
      const body = await response.text();
      logger.warn(
        { status: response.status, instrument: params.instrument, body },
        'OANDA getCandles failed',
      );
      throw new AppError(
        `OANDA API error (${response.status}) for ${params.instrument}`,
        response.status === 400 || response.status === 404 ? response.status : 502,
        'OANDA_CANDLES_ERROR',
      );
    }

    const data = (await response.json()) as OandaCandlesApiResponse;
    return data.candles ?? [];
  }
}

export const oandaClient = new OandaRestClient();