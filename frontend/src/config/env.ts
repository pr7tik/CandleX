const DEFAULT_PROD_API_BASE_URL = 'https://candlex-api.onrender.com';

function normalizeHttpBaseUrl(raw?: string): string {
  const trimmed = raw?.trim() ?? '';
  if (!trimmed) return '';
  return trimmed.replace(/\/+$/, '');
}

function deriveWsUrlFromHttp(httpBaseUrl: string): string | null {
  try {
    const url = new URL(httpBaseUrl);
    url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
    const basePath = url.pathname.replace(/\/+$/, '').replace(/\/api$/, '');
    url.pathname = basePath ? `${basePath}/ws` : '/ws';
    url.search = '';
    url.hash = '';
    return url.toString();
  } catch {
    return null;
  }
}

function normalizeWsUrl(raw?: string): string | null {
  const trimmed = raw?.trim() ?? '';
  if (!trimmed) return null;
  try {
    const url = new URL(trimmed);
    if (url.protocol === 'http:') url.protocol = 'ws:';
    if (url.protocol === 'https:') url.protocol = 'wss:';
    if (url.protocol !== 'ws:' && url.protocol !== 'wss:') {
      return null;
    }
    const basePath = url.pathname.replace(/\/+$/, '');
    url.pathname = basePath === '' ? '/ws' : basePath;
    url.search = '';
    url.hash = '';
    return url.toString();
  } catch {
    return null;
  }
}

const configuredApiBase = normalizeHttpBaseUrl(
  import.meta.env.VITE_API_BASE_URL || import.meta.env.VITE_API_URL,
);

export const API_BASE_URL =
  configuredApiBase || (import.meta.env.PROD ? DEFAULT_PROD_API_BASE_URL : '');

export function buildApiUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  if (!API_BASE_URL) {
    return normalizedPath;
  }
  const baseWithoutTrailingApi =
    API_BASE_URL.endsWith('/api') && normalizedPath.startsWith('/api')
      ? API_BASE_URL.slice(0, -4)
      : API_BASE_URL;
  return `${baseWithoutTrailingApi}${normalizedPath}`;
}

export function resolveWsUrl(): string {
  const configuredWsUrl = normalizeWsUrl(import.meta.env.VITE_WS_URL);
  if (configuredWsUrl) {
    return configuredWsUrl;
  }

  if (API_BASE_URL) {
    const derived = deriveWsUrlFromHttp(API_BASE_URL);
    if (derived) return derived;
  }

  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/ws`;
}
