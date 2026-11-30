import type {
  ApiErrorResponse,
  CandlesResponse,
  InstrumentsResponse,
  Timeframe,
} from '@charting/shared';

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(message: string, status: number, code: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function requestJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  });

  if (!res.ok) {
    let payload: ApiErrorResponse | null = null;
    try {
      payload = (await res.json()) as ApiErrorResponse;
    } catch {
      // ignore non-JSON error bodies
    }
    throw new ApiClientError(
      payload?.error ?? `Request failed (${res.status})`,
      res.status,
      payload?.code ?? 'HTTP_ERROR',
    );
  }

  return (await res.json()) as T;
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