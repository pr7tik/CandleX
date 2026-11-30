import type { OandaGranularity } from '@charting/shared';
import {
  OANDA_REST_URLS,
  env,
  oandaConfigured,
  oandaTokenSource,
} from '../../config/env.js';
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

interface OandaAccountsApiResponse {
  accounts?: Array<{ id?: string }>;
}

export interface FetchCandlesParams {
  instrument: string;
  granularity: OandaGranularity;
  count: number;
  to?: number;
}

export interface ParsedOandaError {
  rawBody: string;
  errorMessage?: string;
  errorCode?: string;
}

export type OandaDiagnosticStatus =
  | 'NOT_CONFIGURED'
  | 'VALID'
  | 'INVALID_CREDENTIALS'
  | 'ENVIRONMENT_MISMATCH'
  | 'INVALID_ACCOUNT_ID'
  | 'OANDA_UNREACHABLE'
  | 'UNKNOWN_ERROR';

export interface OandaDiagnosticResult {
  status: OandaDiagnosticStatus;
  configuredEnv: 'practice' | 'live';
  restBaseUrl: string;
  alternateEnv: 'practice' | 'live';
  alternateRestBaseUrl: string;
  tokenSource: 'OANDA_API_TOKEN' | 'OANDA_API_KEY' | 'none';
  tokenFormatOk: boolean;
  accountIdFormatOk: boolean;
  configuredEnvHttpStatus?: number;
  alternateEnvHttpStatus?: number;
  accountMatchedOnAlternateEnv?: boolean;
  oandaErrorMessage?: string;
  oandaErrorCode?: string;
  message: string;
  checkedAt: number;
}

const REQUEST_TIMEOUT_MS = 10_000;
const DIAGNOSTIC_TIMEOUT_MS = 8_000;
const DIAGNOSTIC_CACHE_TTL_MS = 30_000;
const OANDA_ACCOUNT_ID_REGEX = /^\d{3}-\d{3}-\d+-\d{3}$/;

export function redactOandaSecrets(text: string): string {
  let sanitized = text;
  if (env.oandaApiToken) {
    sanitized = sanitized.split(env.oandaApiToken).join('[REDACTED_TOKEN]');
  }
  if (env.oandaAccountId) {
    sanitized = sanitized.split(env.oandaAccountId).join('[REDACTED_ACCOUNT]');
  }
  return sanitized;
}

export function parseOandaErrorBody(text: string): ParsedOandaError {
  const trimmed = redactOandaSecrets(text.trim()).slice(0, 500);
  if (!trimmed) {
    return { rawBody: '' };
  }

  try {
    const parsed = JSON.parse(trimmed) as {
      errorMessage?: unknown;
      errorCode?: unknown;
    };
    return {
      rawBody: trimmed,
      errorMessage:
        typeof parsed.errorMessage === 'string'
          ? redactOandaSecrets(parsed.errorMessage)
          : undefined,
      errorCode:
        typeof parsed.errorCode === 'string' ? parsed.errorCode : undefined,
    };
  } catch {
    return { rawBody: trimmed };
  }
}

class OandaRestClient {
  private cachedDiagnostic: OandaDiagnosticResult | null = null;
  private inFlightDiagnostic: Promise<OandaDiagnosticResult> | null = null;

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

  private async probeAccountsEndpoint(baseUrl: string): Promise<
    | { ok: true; status: number; accountIds: string[] }
    | { ok: false; status?: number; parsedError: ParsedOandaError; networkError?: string }
  > {
    try {
      const response = await fetch(`${baseUrl}/v3/accounts`, {
        method: 'GET',
        headers: this.getHeaders(),
        signal: AbortSignal.timeout(DIAGNOSTIC_TIMEOUT_MS),
      });

      const bodyText = await response.text().catch(() => '');
      if (!response.ok) {
        return {
          ok: false,
          status: response.status,
          parsedError: parseOandaErrorBody(bodyText),
        };
      }

      const data = JSON.parse(bodyText) as OandaAccountsApiResponse;
      const accountIds = (data.accounts ?? [])
        .map((acct) => acct.id)
        .filter((id): id is string => typeof id === 'string' && id.length > 0);

      return {
        ok: true,
        status: response.status,
        accountIds,
      };
    } catch (err) {
      return {
        ok: false,
        parsedError: { rawBody: '' },
        networkError: redactOandaSecrets(
          err instanceof Error ? err.message : 'Unknown network error',
        ),
      };
    }
  }

  public async diagnoseConnection(
    forceRefresh = false,
  ): Promise<OandaDiagnosticResult> {
    const now = Date.now();
    if (
      !forceRefresh &&
      this.cachedDiagnostic &&
      now - this.cachedDiagnostic.checkedAt < DIAGNOSTIC_CACHE_TTL_MS
    ) {
      return this.cachedDiagnostic;
    }

    if (this.inFlightDiagnostic) {
      return this.inFlightDiagnostic;
    }

    const run = this.runDiagnostic().finally(() => {
      this.inFlightDiagnostic = null;
    });
    this.inFlightDiagnostic = run;
    return run;
  }

  private async runDiagnostic(): Promise<OandaDiagnosticResult> {
    const configuredEnv = env.oandaEnv;
    const restBaseUrl = env.oandaRestBaseUrl;
    const alternateEnv: 'practice' | 'live' =
      configuredEnv === 'practice' ? 'live' : 'practice';
    const alternateRestBaseUrl = OANDA_REST_URLS[alternateEnv];
    const tokenFormatOk =
      Boolean(env.oandaApiToken) &&
      env.oandaApiToken.length >= 20 &&
      !/\s/.test(env.oandaApiToken);
    const accountIdFormatOk = OANDA_ACCOUNT_ID_REGEX.test(env.oandaAccountId);

    const baseInfo = {
      configuredEnv,
      restBaseUrl,
      alternateEnv,
      alternateRestBaseUrl,
      tokenSource: oandaTokenSource,
      tokenFormatOk,
      accountIdFormatOk,
    };

    if (!oandaConfigured) {
      const result: OandaDiagnosticResult = {
        ...baseInfo,
        status: 'NOT_CONFIGURED',
        message:
          'OANDA credentials are not configured (missing or placeholder OANDA_API_TOKEN / OANDA_ACCOUNT_ID).',
        checkedAt: Date.now(),
      };
      this.cachedDiagnostic = result;
      return result;
    }

    const configuredProbe = await this.probeAccountsEndpoint(restBaseUrl);

    if (configuredProbe.ok) {
      const accountMatched = configuredProbe.accountIds.includes(env.oandaAccountId);
      const result: OandaDiagnosticResult = accountMatched
        ? {
            ...baseInfo,
            status: 'VALID',
            configuredEnvHttpStatus: configuredProbe.status,
            message: `OANDA token and account ID verified for '${configuredEnv}' (${restBaseUrl}).`,
            checkedAt: Date.now(),
          }
        : {
            ...baseInfo,
            status: 'INVALID_ACCOUNT_ID',
            configuredEnvHttpStatus: configuredProbe.status,
            message: `OANDA API token is valid for '${configuredEnv}', but OANDA_ACCOUNT_ID did not match any of the ${configuredProbe.accountIds.length} accessible account(s).`,
            checkedAt: Date.now(),
          };
      this.cachedDiagnostic = result;
      return result;
    }

    if (configuredProbe.networkError) {
      const result: OandaDiagnosticResult = {
        ...baseInfo,
        status: 'OANDA_UNREACHABLE',
        message: `Failed to reach OANDA '${configuredEnv}' endpoint (${restBaseUrl}): ${configuredProbe.networkError}`,
        checkedAt: Date.now(),
      };
      this.cachedDiagnostic = result;
      return result;
    }

    const configuredStatus = configuredProbe.status;
    const { errorMessage, errorCode } = configuredProbe.parsedError;

    if (configuredStatus === 401 || configuredStatus === 403) {
      const alternateProbe = await this.probeAccountsEndpoint(alternateRestBaseUrl);

      if (alternateProbe.ok) {
        const accountMatchedOnAlternateEnv = alternateProbe.accountIds.includes(
          env.oandaAccountId,
        );
        const result: OandaDiagnosticResult = {
          ...baseInfo,
          status: 'ENVIRONMENT_MISMATCH',
          configuredEnvHttpStatus: configuredStatus,
          alternateEnvHttpStatus: alternateProbe.status,
          accountMatchedOnAlternateEnv,
          oandaErrorMessage: errorMessage,
          oandaErrorCode: errorCode,
          message: `OANDA rejected the token on '${configuredEnv}' (${restBaseUrl}, HTTP ${configuredStatus}), but accepted it on '${alternateEnv}' (${alternateRestBaseUrl}). Set OANDA_ENV=${alternateEnv}${
            accountMatchedOnAlternateEnv
              ? '.'
              : ' and verify OANDA_ACCOUNT_ID belongs to that environment.'
          }`,
          checkedAt: Date.now(),
        };
        this.cachedDiagnostic = result;
        return result;
      }

      const result: OandaDiagnosticResult = {
        ...baseInfo,
        status: 'INVALID_CREDENTIALS',
        configuredEnvHttpStatus: configuredStatus,
        alternateEnvHttpStatus: alternateProbe.status,
        oandaErrorMessage: errorMessage,
        oandaErrorCode: errorCode,
        message:
          alternateProbe.status === 401 || alternateProbe.status === 403
            ? `OANDA rejected the API token on both '${configuredEnv}' (HTTP ${configuredStatus}) and '${alternateEnv}' (HTTP ${alternateProbe.status})${
                errorMessage ? `: ${errorMessage}` : '.'
              } Generate a new Personal Access Token in OANDA and update ${
                oandaTokenSource === 'none' ? 'OANDA_API_TOKEN' : oandaTokenSource
              }.`
            : `OANDA rejected the API token on '${configuredEnv}' (HTTP ${configuredStatus}${
                errorMessage ? `: ${errorMessage}` : ''
              }); alternate '${alternateEnv}' check returned ${
                alternateProbe.status ?? alternateProbe.networkError ?? 'unknown error'
              }.`,
        checkedAt: Date.now(),
      };
      this.cachedDiagnostic = result;
      return result;
    }

    const result: OandaDiagnosticResult = {
      ...baseInfo,
      status: 'UNKNOWN_ERROR',
      configuredEnvHttpStatus: configuredStatus,
      oandaErrorMessage: errorMessage,
      oandaErrorCode: errorCode,
      message: `OANDA '${configuredEnv}' returned unexpected HTTP ${configuredStatus}${
        errorMessage ? `: ${errorMessage}` : ''
      }.`,
      checkedAt: Date.now(),
    };
    this.cachedDiagnostic = result;
    return result;
  }

  private async handleErrorResponse(
    response: Response,
    endpointLabel: string,
    errorCode: 'OANDA_API_ERROR' | 'OANDA_CANDLES_ERROR',
    contextMessage: string,
  ): Promise<never> {
    const bodyText = await response.text().catch(() => '');
    const parsedError = parseOandaErrorBody(bodyText);
    const wwwAuthenticate = response.headers.get('www-authenticate') ?? undefined;
    const requestId =
      response.headers.get('requestid') ??
      response.headers.get('x-request-id') ??
      undefined;

    const isAuthOrAccountFailure =
      response.status === 401 ||
      response.status === 403 ||
      (response.status === 404 && errorCode === 'OANDA_API_ERROR');

    const diagnostic = isAuthOrAccountFailure
      ? await this.diagnoseConnection()
      : undefined;

    const logPayload = {
      status: response.status,
      statusText: response.statusText,
      endpoint: endpointLabel,
      oandaEnv: env.oandaEnv,
      restBaseUrl: env.oandaRestBaseUrl,
      oandaErrorMessage: parsedError.errorMessage,
      oandaErrorCode: parsedError.errorCode,
      responseBody: parsedError.rawBody,
      wwwAuthenticate,
      requestId,
      diagnosticStatus: diagnostic?.status,
      diagnosticMessage: diagnostic?.message,
    };

    if (response.status >= 500 || isAuthOrAccountFailure) {
      logger.error(logPayload, contextMessage);
    } else {
      logger.warn(logPayload, contextMessage);
    }

    const httpStatus =
      response.status === 400 ||
      response.status === 401 ||
      response.status === 403 ||
      response.status === 404
        ? response.status
        : 502;

    throw new AppError(
      `OANDA API error (${response.status})${
        parsedError.errorMessage ? `: ${parsedError.errorMessage}` : ''
      }`,
      httpStatus,
      errorCode,
      {
        oandaStatus: response.status,
        oandaErrorMessage: parsedError.errorMessage,
        oandaErrorCode: parsedError.errorCode,
        diagnostic: diagnostic?.status,
        hint: diagnostic?.message,
      },
    );
  }

  public async getAccountInstruments(): Promise<OandaRawInstrument[]> {
    const url = `${env.oandaRestBaseUrl}/v3/accounts/${encodeURIComponent(
      env.oandaAccountId,
    )}/instruments`;

    const response = await fetch(url, {
      method: 'GET',
      headers: this.getHeaders(),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    if (!response.ok) {
      return this.handleErrorResponse(
        response,
        '/v3/accounts/[REDACTED_ACCOUNT]/instruments',
        'OANDA_API_ERROR',
        'OANDA getAccountInstruments failed',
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

    const encodedInstrument = encodeURIComponent(params.instrument);
    const url = `${env.oandaRestBaseUrl}/v3/instruments/${encodedInstrument}/candles?${search.toString()}`;

    const response = await fetch(url, {
      method: 'GET',
      headers: this.getHeaders(),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    if (!response.ok) {
      return this.handleErrorResponse(
        response,
        `/v3/instruments/${encodedInstrument}/candles`,
        'OANDA_CANDLES_ERROR',
        `OANDA getCandles failed for ${params.instrument}`,
      );
    }

    const data = (await response.json()) as OandaCandlesApiResponse;
    return data.candles ?? [];
  }
}

export const oandaClient = new OandaRestClient();