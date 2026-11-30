import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';
import type { DataSourceMode } from '@charting/shared';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Load root .env first, then fallback to local backend/.env if present
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const stripOuterQuotes = (value: string): string => {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
};

const normalizeOandaToken = (value: string): string =>
  stripOuterQuotes(value).replace(/^bearer\s+/i, '').trim();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  CORS_ORIGIN: z.string().default('http://localhost:5173'),
  OANDA_ENV: z
    .preprocess(
      (val) => (typeof val === 'string' && val.trim() !== '' ? val.trim().toLowerCase() : undefined),
      z.enum(['practice', 'live']).default('practice'),
    ),
  OANDA_API_TOKEN: z.string().optional().default(''),
  OANDA_API_KEY: z.string().optional().default(''),
  OANDA_ACCOUNT_ID: z.string().optional().default(''),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const raw = parsed.data;

const tokenFromPrimary = normalizeOandaToken(raw.OANDA_API_TOKEN);
const tokenFromFallback = normalizeOandaToken(raw.OANDA_API_KEY);
const rawToken = tokenFromPrimary || tokenFromFallback;
const rawAccountId = stripOuterQuotes(raw.OANDA_ACCOUNT_ID);

export const oandaTokenSource: 'OANDA_API_TOKEN' | 'OANDA_API_KEY' | 'none' =
  tokenFromPrimary
    ? 'OANDA_API_TOKEN'
    : tokenFromFallback
      ? 'OANDA_API_KEY'
      : 'none';

const hasPlaceholderToken =
  !rawToken ||
  rawToken.includes('your_oanda_v20') ||
  !rawAccountId ||
  rawAccountId.includes('your_oanda_account');

export const oandaConfigured = !hasPlaceholderToken;

export const dataSourceMode: DataSourceMode = !oandaConfigured
  ? 'mock-dev'
  : raw.OANDA_ENV === 'live'
    ? 'oanda-live'
    : 'oanda-practice';

export const OANDA_REST_URLS = {
  practice: 'https://api-fxpractice.oanda.com',
  live: 'https://api-fxtrade.oanda.com',
} as const;

export const OANDA_STREAM_URLS = {
  practice: 'https://stream-fxpractice.oanda.com',
  live: 'https://stream-fxtrade.oanda.com',
} as const;

const DEFAULT_DEV_CORS_ORIGIN = 'http://localhost:5173';
const DEFAULT_PROD_CORS_ORIGINS = [
  'https://candlex-v1.pages.dev',
  'http://localhost:5173',
] as const;

const parseCorsOrigins = (
  rawCorsOrigin: string,
  nodeEnv: 'development' | 'production' | 'test',
): { corsOrigins: string[]; corsAllowAll: boolean } => {
  const entries = rawCorsOrigin
    .split(',')
    .map((entry) => stripOuterQuotes(entry).replace(/\/+$/, ''))
    .filter(Boolean);

  if (entries.includes('*')) {
    return { corsOrigins: ['*'], corsAllowAll: true };
  }

  const originSet = new Set(entries);
  if (
    nodeEnv === 'production' &&
    (originSet.size === 0 ||
      (originSet.size === 1 && originSet.has(DEFAULT_DEV_CORS_ORIGIN)))
  ) {
    for (const origin of DEFAULT_PROD_CORS_ORIGINS) {
      originSet.add(origin);
    }
  }

  return {
    corsOrigins: Array.from(originSet),
    corsAllowAll: false,
  };
};

const { corsOrigins, corsAllowAll } = parseCorsOrigins(
  raw.CORS_ORIGIN,
  raw.NODE_ENV,
);

export const env = {
  nodeEnv: raw.NODE_ENV,
  port: raw.PORT,
  corsOrigin: raw.CORS_ORIGIN,
  corsOrigins,
  corsAllowAll,
  oandaEnv: raw.OANDA_ENV,
  oandaApiToken: oandaConfigured ? rawToken : '',
  oandaAccountId: oandaConfigured ? rawAccountId : '',
  oandaRestBaseUrl: OANDA_REST_URLS[raw.OANDA_ENV],
  oandaStreamBaseUrl: OANDA_STREAM_URLS[raw.OANDA_ENV],
} as const;