import type { OandaGranularity } from '@candlex/shared';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { AppError } from '../middleware/errorHandler.js';

export interface OandaInstrumentRaw {
  name: string;
  type: string;
  displayName: string;
  pipLocation: number;
  displayPrecision: number;
}

export interface OandaCandlestickSide {
  o: string;
  h: string;
  l: string;
  c: string;
}

export interface OandaCandleRaw {
  time: string;
  volume: number;
  complete: boolean;
  mid?: OandaCandlestickSide;
  bid?: OandaCandlestickSide;
  ask?: OandaCandlestickSide;
}

export interface OandaInstrumentsResponse {
  instruments: OandaInstrumentRaw[];
  lastTransactionID?: string;
}

export interface OandaCandlesResponse {
  instrument: string;
  granularity: OandaGranularity;
  candles: OandaCandleRaw[];
}

export interface FetchCandlesParams {
  granularity: OandaGranularity;
  count: number;
  price?: string;
  to?: number;
}

export class OandaClient {
  private get baseUrl(): string {
    return env.OANDA_ENV === 'live'
      ? 'https://api-fxtrade.oanda.com'
      : 'https://api-fxpractice.oanda.com';
  }

  private assertConfigured(): void {
    if (!env.oandaConfigured) {
      throw new AppError('OANDA API credentials are not configured on the backend', 503);
    }
  }

  private async request<T>(path: string, searchParams?: Record<string, string>): Promise<T> {
    this.assertConfigured();

    const url = new URL(`${this.baseUrl}${path}`);
    if (searchParams) {
      for (const [key, value] of Object.entries(searchParams)) {
        url.searchParams.set(key, value);
      }
    }

    let response: Response;
    try {
      response = await fetch(url, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${env.OANDA_API_TOKEN}`,
          'Accept-Datetime-Format': 'UNIX',
          'Content-Type': 'application/json',
        },
        signal: AbortSignal.timeout(12_000),
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown OANDA network failure';
      logger.error('OANDA HTTP request failed', { path, message });
      throw new AppError(`OANDA request failed: ${message}`, 502);
    }

    if (!response.ok) {
      let oandaMessage = `OANDA HTTP ${response.status}`;
      try {
        const errBody = (await response.json()) as { errorMessage?: string; errorCode?: string };
        if (errBody.errorMessage) {
          oandaMessage = errBody.errorMessage;
        }
      } catch {
        // Fallback to HTTP status text
      }

      logger.warn('OANDA API returned error status', {
        path,
        status: response.status,
        message: oandaMessage,
      });

      const mappedStatus =
        response.status === 401 || response.status === 403
          ? 502
          : response.status === 400 || response.status === 404
            ? 400
            : 502;

      throw new AppError(`OANDA API error (${response.status}): ${oandaMessage}`, mappedStatus);
    }

    return (await response.json()) as T;
  }

  async getAccountInstruments(): Promise<OandaInstrumentsResponse> {
    return this.request<OandaInstrumentsResponse>(
      `/v3/accounts/${encodeURIComponent(env.OANDA_ACCOUNT_ID)}/instruments`,
    );
  }

  async getInstrumentCandles(
    instrument: string,
    params: FetchCandlesParams,
  ): Promise<OandaCandlesResponse> {
    const query: Record<string, string> = {
      granularity: params.granularity,
      price: params.price ?? 'MBA',
      count: String(params.count),
    };
    if (params.to !== undefined) {
      query.to = String(params.to);
    }

    return this.request<OandaCandlesResponse>(
      `/v3/instruments/${encodeURIComponent(instrument)}/candles`,
      query,
    );
  }
}

export const oandaClient = new OandaClient();
