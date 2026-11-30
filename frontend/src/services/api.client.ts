import type {
  ApiErrorResponse,
  CandlesResponse,
  InstrumentsResponse,
  Timeframe,
} from '@charting/shared';
import { API_BASE_URL, buildApiUrl } from '../config/env';

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(message: string, status: number, code: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function isHtmlPayload(contentType: string, rawText: string): boolean {
  if (contentType.includes('text/html')) {
    return true;
  }
  const trimmed = rawText.trimStart().toLowerCase();
  return trimmed.startsWith('<!doctype') || trimmed.startsWith('<html') || trimmed.startsWith('<');
}

function tryParseJson<T>(rawText: string): T | null {
  try {
    return JSON.parse(rawText) as T;
  } catch {
    return null;
  }
}

async function requestJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  const url = buildApiUrl(path);
  const res = await fetch(url, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  });

  const contentType = (res.headers.get('content-type') ?? '').toLowerCase();
  const rawText = await res.text();
  const htmlResponse = isHtmlPayload(contentType, rawText);

  if (!res.ok) {
    const payload = htmlResponse ? null : tryParseJson<ApiErrorResponse>(rawText);
    if (payload?.error) {
      throw new ApiClientError(
        payload.error,
        res.status,
        payload.code ?? 'HTTP_ERROR',
      );
    }

    if (htmlResponse) {
      throw new ApiClientError(
        `API returned HTML error page (HTTP ${res.status}) for ${path}. Verify backend URL (${API_BASE_URL || 'same-origin'}).`,
        res.status,
        'HTML_ERROR_RESPONSE',
      );
    }

    throw new ApiClientError(
      rawText.trim().slice(0, 200) || `Request failed (${res.status})`,
      res.status,
      'HTTP_ERROR',
    );
  }

  if (htmlResponse) {
    throw new ApiClientError(
      `Expected JSON from ${path} but received HTML (HTTP ${res.status}). Check VITE_API_BASE_URL configuration (${API_BASE_URL || 'same-origin'}).`,
      res.status,
      'NON_JSON_RESPONSE',
    );
  }

  const parsed = tryParseJson<T>(rawText);
  if (parsed === null || typeof parsed !== 'object') {
    throw new ApiClientError(
      `Invalid JSON response received from ${path} (HTTP ${res.status})`,
      res.status,
      'INVALID_JSON_RESPONSE',
    );
  }

  return parsed;
}

export function fetchAvailableInstruments(
  signal?: AbortSignal,
): Promise<InstrumentsResponse> {
  return requestJson<InstrumentsResponse>('/api/instruments', signal);
}

export function fetchHistoricalCandles(
  instrument: string,
  timeframe: Timeframe,
  count = 500,
  signal?: AbortSignal,
): Promise<CandlesResponse> {
  const qs = new URLSearchParams({
    instrument,
    timeframe,
    count: String(count),
  });
  return requestJson<CandlesResponse>(`/api/candles?${qs.toString()}`, signal);
}