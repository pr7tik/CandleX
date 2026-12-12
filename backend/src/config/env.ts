import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load root .env first if present, falling back to backend/.env (skip in unit tests)
if (process.env.NODE_ENV !== 'test') {
  const candidateEnvPaths = [
    path.resolve(__dirname, '../../../.env'),
    path.resolve(__dirname, '../../.env'),
    path.resolve(process.cwd(), '.env'),
  ];

  for (const envPath of candidateEnvPaths) {
    if (fs.existsSync(envPath)) {
      dotenv.config({ path: envPath });
      break;
    }
  }
}

function parseOriginsList(raw: string): string[] {
  return raw
    .split(',')
    .map((entry) => entry.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

const DEV_DEFAULT_JWT_SECRET = 'candlex-dev-secret-change-in-production-min-32-chars';
const EXAMPLE_PLACEHOLDER_JWT_SECRETS = new Set([
  DEV_DEFAULT_JWT_SECRET,
  'replace-with-a-long-random-secret-at-least-32-chars',
]);

export function isValidProductionJwtSecret(secret: string): boolean {
  const trimmed = secret.trim();
  return trimmed.length >= 32 && !EXAMPLE_PLACEHOLDER_JWT_SECRETS.has(trimmed);
}

const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  FRONTEND_ORIGIN: z
    .string()
    .default('http://localhost:5173')
    .refine(
      (val) =>
        parseOriginsList(val).every((item) => {
          try {
            const parsedUrl = new URL(item);
            return parsedUrl.protocol === 'http:' || parsedUrl.protocol === 'https:';
          } catch {
            return false;
          }
        }),
      'FRONTEND_ORIGIN must be one or more comma-separated http/https URLs',
    ),
  OANDA_ENV: z.enum(['practice', 'live']).default('practice'),
  OANDA_API_TOKEN: z.string().optional().default(''),
  OANDA_ACCOUNT_ID: z.string().optional().default(''),
  DATABASE_URL: z.string().optional().default(''),
  DATABASE_SSL: z
    .string()
    .optional()
    .default('auto')
    .transform((v) => {
      const normalized = v.trim().toLowerCase();
      if (normalized === 'true' || normalized === '1') return true as const;
      if (normalized === 'false' || normalized === '0') return false as const;
      return 'auto' as const;
    }),
  JWT_SECRET: z.string().optional().default(DEV_DEFAULT_JWT_SECRET),
  JWT_EXPIRES_IN: z.string().optional().default('7d'),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('[env] Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

if (
  parsed.data.NODE_ENV === 'production' &&
  !isValidProductionJwtSecret(parsed.data.JWT_SECRET)
) {
  console.error(
    '[env] Fatal: JWT_SECRET must be set to a unique secret of at least 32 characters in production.',
  );
  process.exit(1);
}

const allowedOrigins = parseOriginsList(parsed.data.FRONTEND_ORIGIN);

export const env = {
  ...parsed.data,
  FRONTEND_ORIGIN: allowedOrigins[0] ?? 'http://localhost:5173',
  allowedOrigins,
  oandaConfigured: Boolean(parsed.data.OANDA_API_TOKEN.trim() && parsed.data.OANDA_ACCOUNT_ID.trim()),
  dbConfigured: Boolean(parsed.data.DATABASE_URL.trim()),
} as const;
