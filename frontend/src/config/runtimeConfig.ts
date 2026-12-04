function readViteEnvVar(name: 'VITE_API_BASE_URL' | 'VITE_WS_URL'): string {
  const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
  const raw = metaEnv?.[name] ?? '';
  return typeof raw === 'string' ? raw.trim().replace(/\/+$/, '') : '';
}

export const API_BASE_URL = readViteEnvVar('VITE_API_BASE_URL');

export function getApiUrl(path: string): string {
  if (!API_BASE_URL) return path;
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL}${normalizedPath}`;
}

export function getWsUrl(): string {
  const explicitWs = readViteEnvVar('VITE_WS_URL');
  if (explicitWs) {
    return explicitWs.endsWith('/ws') ? explicitWs : `${explicitWs}/ws`;
  }

  if (API_BASE_URL) {
    const wsBase = API_BASE_URL.replace(/^https:\/\//i, 'wss://').replace(/^http:\/\//i, 'ws://');
    return `${wsBase}/ws`;
  }

  if (typeof window !== 'undefined') {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${protocol}//${window.location.host}/ws`;
  }

  return 'ws://127.0.0.1:4000/ws';
}
