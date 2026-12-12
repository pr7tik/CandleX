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

export interface OandaPriceBucketRaw {
  price: string;
  liquidity?: number;
}

export interface OandaPricingItemRaw {
  type?: string;
  instrument: string;
  time: string;
  tradeable?: boolean;
  status?: string;
  bids?: OandaPriceBucketRaw[];
  asks?: OandaPriceBucketRaw[];
  closeoutBid?: string;
  closeoutAsk?: string;
}

export interface OandaPricingResponse {
  prices: OandaPricingItemRaw[];
  time?: string;
}

export interface FetchCandlesParams {
  granularity: OandaGranularity;
  count: number;
  price?: string;
  to?: number;
  from?: number;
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

    const retryableStatuses = new Set([429, 502, 503, 504]);
    const retryDelaysMs = [350, 900];
    let response: Response | null = null;
    let lastErrorMessage = 'Unknown OANDA network failure';

    for (let attempt = 0; attempt <= retryDelaysMs.length; attempt += 1) {
      try {
        response = await fetch(url, {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${env.OANDA_API_TOKEN}`,
            'Accept-Datetime-Format': 'UNIX',
            'Content-Type': 'application/json',
          },
          signal: AbortSignal.timeout(15_000),
        });
      } catch (err) {
        lastErrorMessage = err instanceof Error ? err.message : 'Unknown OANDA network failure';
        if (attempt < retryDelaysMs.length) {
          await new Promise((resolve) => setTimeout(resolve, retryDelaysMs[attempt]));
          continue;
        }
        logger.error('OANDA HTTP request failed', { path, message: lastErrorMessage });
        throw new AppError(`OANDA request failed: ${lastErrorMessage}`, 502);
      }

      if (response.ok || !retryableStatuses.has(response.status) || attempt >= retryDelaysMs.length) {
        break;
      }

      logger.warn('OANDA API transient status, retrying', {
        path,
        status: response.status,
        attempt: attempt + 1,
      });
      await new Promise((resolve) => setTimeout(resolve, retryDelaysMs[attempt]));
    }

    if (!response) {
      throw new AppError(`OANDA request failed: ${lastErrorMessage}`, 502);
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
    } else if (params.from !== undefined) {
      query.from = String(params.from);
    }

    return this.request<OandaCandlesResponse>(
      `/v3/instruments/${encodeURIComponent(instrument)}/candles`,
      query,
    );
  }

  async getAccountPricing(instruments: string[]): Promise<OandaPricingResponse> {
    return this.request<OandaPricingResponse>(
      `/v3/accounts/${encodeURIComponent(env.OANDA_ACCOUNT_ID)}/pricing`,
      { instruments: instruments.join(',') },
    );
  }
}

export const oandaClient = new OandaClient();
