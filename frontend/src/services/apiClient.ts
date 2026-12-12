import type {
  AuthSessionResponse,
  AuthUser,
  CandlesResponse,
  ChartLayoutSnapshot,
  ChartLayoutSummary,
  ChartSettings,
  CreateLayoutPayload,
  HealthResponse,
  InstrumentsResponse,
  ListType,
  QuotesResponse,
  SaveLayoutPayload,
  SavedIndicatorRecord,
  Timeframe,
  WatchlistsSnapshot,
} from '@candlex/shared';

import { getApiUrl } from '../config/runtimeConfig';

const AUTH_TOKEN_KEY = 'candlex.authToken.v1';

export function getStoredAuthToken(): string | null {
  try {
    return localStorage.getItem(AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredAuthToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(AUTH_TOKEN_KEY, token);
    else localStorage.removeItem(AUTH_TOKEN_KEY);
  } catch {
    // Ignore storage errors
  }
}

function authHeaders(extra?: Record<string, string>): Record<string, string> {
  const token = getStoredAuthToken();
  return {
    Accept: 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...extra,
  };
}

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function fetchWithTimeout(
  input: RequestInfo | URL,
  init: RequestInit = {},
  timeoutMs = 15_000,
): Promise<Response> {
  if (init.signal) {
    return fetch(input, init);
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function parseJsonOrThrow<T>(response: Response): Promise<T> {
  if (!response.ok) {
    let message = `Request failed with HTTP ${response.status}`;
    try {
      const errBody = (await response.json()) as { error?: string };
      if (errBody?.error) {
        message = errBody.error;
      }
    } catch {
      // Ignore non-JSON error body
    }
    throw new ApiError(message, response.status);
  }
  return (await response.json()) as T;
}

export async function fetchBackendHealth(): Promise<HealthResponse | null> {
  try {
    const response = await fetchWithTimeout(
      getApiUrl('/api/health'),
      { headers: { Accept: 'application/json' } },
      8_000,
    );
    if (!response.ok) return null;
    return (await response.json()) as HealthResponse;
  } catch {
    return null;
  }
}

export async function fetchInstruments(
  refresh = false,
  signal?: AbortSignal,
): Promise<InstrumentsResponse> {
  const query = refresh ? '?refresh=true' : '';
  const response = await fetch(getApiUrl(`/api/market/instruments${query}`), {
    headers: { Accept: 'application/json' },
    signal,
  });
  return parseJsonOrThrow<InstrumentsResponse>(response);
}

export async function fetchHistoricalCandles(
  instrument: string,
  timeframe: Timeframe,
  count = 500,
  signal?: AbortSignal,
  options?: { to?: number; from?: number },
): Promise<CandlesResponse> {
  const params = new URLSearchParams({
    instrument,
    timeframe,
    count: String(count),
  });
  if (options?.to !== undefined) {
    params.set('to', String(options.to));
  } else if (options?.from !== undefined) {
    params.set('from', String(options.from));
  }
  const response = await fetch(getApiUrl(`/api/market/candles?${params.toString()}`), {
    headers: { Accept: 'application/json' },
    signal,
  });
  return parseJsonOrThrow<CandlesResponse>(response);
}

export async function fetchBatchQuotes(
  instruments: string[],
  signal?: AbortSignal,
): Promise<QuotesResponse> {
  const params = new URLSearchParams({
    instruments: instruments.join(','),
  });
  const response = await fetch(getApiUrl(`/api/market/quotes?${params.toString()}`), {
    headers: { Accept: 'application/json' },
    signal,
  });
  return parseJsonOrThrow<QuotesResponse>(response);
}

// ---------------- Phase 7: Auth, Settings, Watchlists, Indicators & Layouts ----------------

export async function registerAccount(
  userId: string,
  password: string,
): Promise<AuthSessionResponse> {
  const response = await fetch(getApiUrl('/api/auth/register'), {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ userId, password }),
  });
  return parseJsonOrThrow<AuthSessionResponse>(response);
}

export async function loginAccount(
  userId: string,
  password: string,
): Promise<AuthSessionResponse> {
  const response = await fetch(getApiUrl('/api/auth/login'), {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ userId, password }),
  });
  return parseJsonOrThrow<AuthSessionResponse>(response);
}

export async function updateUserAvatar(
  avatarUrl: string | null,
): Promise<{ user: AuthUser }> {
  const response = await fetch(getApiUrl('/api/auth/avatar'), {
    method: 'PATCH',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ avatarUrl }),
  });
  return parseJsonOrThrow<{ user: AuthUser }>(response);
}

export async function fetchCurrentUser(): Promise<{ user: AuthUser }> {
  const response = await fetchWithTimeout(
    getApiUrl('/api/auth/me'),
    { headers: authHeaders() },
    8_000,
  );
  return parseJsonOrThrow<{ user: AuthUser }>(response);
}

export async function fetchUserSettings(): Promise<{ settings: ChartSettings | null }> {
  const response = await fetch(getApiUrl('/api/settings'), {
    headers: authHeaders(),
  });
  return parseJsonOrThrow<{ settings: ChartSettings | null }>(response);
}

export async function saveUserSettings(settings: ChartSettings): Promise<{ settings: ChartSettings }> {
  const response = await fetch(getApiUrl('/api/settings'), {
    method: 'PUT',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(settings),
  });
  return parseJsonOrThrow<{ settings: ChartSettings }>(response);
}

export async function fetchUserWatchlists(): Promise<WatchlistsSnapshot> {
  const response = await fetch(getApiUrl('/api/watchlists'), {
    headers: authHeaders(),
  });
  return parseJsonOrThrow<WatchlistsSnapshot>(response);
}

export async function saveUserWatchlist(
  listType: ListType,
  instruments: string[],
): Promise<{ listType: ListType; instruments: string[] }> {
  const response = await fetch(getApiUrl(`/api/watchlists/${listType}`), {
    method: 'PUT',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ instruments }),
  });
  return parseJsonOrThrow<{ listType: ListType; instruments: string[] }>(response);
}

export async function fetchSavedIndicators(): Promise<{ indicators: SavedIndicatorRecord[] }> {
  const response = await fetch(getApiUrl('/api/indicators'), {
    headers: authHeaders(),
  });
  return parseJsonOrThrow<{ indicators: SavedIndicatorRecord[] }>(response);
}

export async function createRemoteIndicator(
  payload: Omit<SavedIndicatorRecord, 'id' | 'createdAt' | 'updatedAt'>,
): Promise<{ indicator: SavedIndicatorRecord }> {
  const response = await fetch(getApiUrl('/api/indicators'), {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow<{ indicator: SavedIndicatorRecord }>(response);
}

export async function updateRemoteIndicator(
  id: string,
  payload: Omit<SavedIndicatorRecord, 'id' | 'createdAt' | 'updatedAt'>,
): Promise<{ indicator: SavedIndicatorRecord }> {
  const response = await fetch(getApiUrl(`/api/indicators/${encodeURIComponent(id)}`), {
    method: 'PUT',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow<{ indicator: SavedIndicatorRecord }>(response);
}

export async function deleteRemoteIndicator(id: string): Promise<void> {
  const response = await fetch(getApiUrl(`/api/indicators/${encodeURIComponent(id)}`), {
    method: 'DELETE',
    headers: authHeaders(),
  });
  if (!response.ok && response.status !== 204) {
    await parseJsonOrThrow(response);
  }
}

export async function fetchLayouts(): Promise<{ layouts: ChartLayoutSummary[] }> {
  const response = await fetch(getApiUrl('/api/layouts'), {
    headers: authHeaders(),
  });
  return parseJsonOrThrow<{ layouts: ChartLayoutSummary[] }>(response);
}

export async function fetchLayoutById(id: string): Promise<{ layout: ChartLayoutSnapshot }> {
  const response = await fetch(getApiUrl(`/api/layouts/${encodeURIComponent(id)}`), {
    headers: authHeaders(),
  });
  return parseJsonOrThrow<{ layout: ChartLayoutSnapshot }>(response);
}

export async function createRemoteLayout(
  payload: CreateLayoutPayload,
): Promise<{ layout: ChartLayoutSnapshot }> {
  const response = await fetch(getApiUrl('/api/layouts'), {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow<{ layout: ChartLayoutSnapshot }>(response);
}

export async function renameRemoteLayout(
  id: string,
  name: string,
): Promise<{ layout: ChartLayoutSummary }> {
  const response = await fetch(getApiUrl(`/api/layouts/${encodeURIComponent(id)}`), {
    method: 'PATCH',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ name }),
  });
  return parseJsonOrThrow<{ layout: ChartLayoutSummary }>(response);
}

export async function saveRemoteLayout(
  id: string,
  payload: SaveLayoutPayload,
): Promise<{ layout: ChartLayoutSnapshot }> {
  const response = await fetch(getApiUrl(`/api/layouts/${encodeURIComponent(id)}`), {
    method: 'PUT',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });
  return parseJsonOrThrow<{ layout: ChartLayoutSnapshot }>(response);
}

export async function deleteRemoteLayout(id: string): Promise<void> {
  const response = await fetch(getApiUrl(`/api/layouts/${encodeURIComponent(id)}`), {
    method: 'DELETE',
    headers: authHeaders(),
  });
  if (!response.ok && response.status !== 204) {
    await parseJsonOrThrow(response);
  }
}
