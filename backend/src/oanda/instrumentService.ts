import {
  DEFAULT_INSTRUMENTS,
  findInstrumentMeta,
  type Instrument,
  type InstrumentCategory,
  type InstrumentsResponse,
  type MarketDataSource,
} from '@candlex/shared';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { oandaClient, type OandaInstrumentRaw } from './oandaClient.js';

const CACHE_TTL_MS = 10 * 60 * 1000;

interface InstrumentCacheEntry {
  expiresAt: number;
  payload: InstrumentsResponse;
}

let cachedEntry: InstrumentCacheEntry | null = null;

function inferCategory(raw: OandaInstrumentRaw): InstrumentCategory {
  const known = findInstrumentMeta(raw.name);
  if (known) return known.category;

  const upper = raw.name.toUpperCase();
  if (
    raw.type === 'METAL' ||
    upper.startsWith('XAU_') ||
    upper.startsWith('XAG_') ||
    upper.startsWith('XPT_') ||
    upper.startsWith('XPD_')
  ) {
    return 'metals';
  }
  if (
    upper.startsWith('BTC_') ||
    upper.startsWith('ETH_') ||
    upper.startsWith('LTC_') ||
    upper.startsWith('BCH_') ||
    upper.startsWith('MBTC_')
  ) {
    return 'crypto';
  }
  if (
    upper.startsWith('NAS100_') ||
    upper.startsWith('SPX500_') ||
    upper.startsWith('US30_') ||
    upper.startsWith('US2000_') ||
    upper.startsWith('UK100_') ||
    upper.startsWith('DE30_') ||
    upper.startsWith('JP225') ||
    upper.startsWith('AU200_') ||
    upper.startsWith('FR40_') ||
    upper.startsWith('HK33_') ||
    upper.startsWith('SG30_') ||
    upper.startsWith('NL25_') ||
    upper.startsWith('CN50_') ||
    upper.startsWith('EU50_') ||
    upper.startsWith('ESPIX_') ||
    upper.startsWith('CH20_') ||
    upper.startsWith('CHINAH_')
  ) {
    return 'indices';
  }
  if (raw.type === 'CURRENCY') {
    return 'forex';
  }
  return 'other';
}

function mapOandaInstrument(raw: OandaInstrumentRaw): Instrument {
  const known = findInstrumentMeta(raw.name);
  const [baseCurrency = raw.name, quoteCurrency = 'USD'] = raw.name.split('_');

  return {
    id: raw.name,
    displayName: known?.displayName ?? raw.displayName,
    category: inferCategory(raw),
    baseCurrency: known?.baseCurrency ?? baseCurrency,
    quoteCurrency: known?.quoteCurrency ?? quoteCurrency,
    pipLocation: raw.pipLocation,
    displayPrecision: raw.displayPrecision,
    aliases: known?.aliases,
    available: true,
    oandaType: raw.type,
  };
}

const PRIORITY_INDEX = new Map<string, number>(
  DEFAULT_INSTRUMENTS.map((inst, idx) => [inst.id, idx]),
);

function sortInstruments(list: Instrument[]): Instrument[] {
  return [...list].sort((a, b) => {
    const pa = PRIORITY_INDEX.get(a.id);
    const pb = PRIORITY_INDEX.get(b.id);
    if (pa !== undefined && pb !== undefined) return pa - pb;
    if (pa !== undefined) return -1;
    if (pb !== undefined) return 1;
    return a.id.localeCompare(b.id);
  });
}

export async function getAvailableInstruments(forceRefresh = false): Promise<InstrumentsResponse> {
  if (!forceRefresh && cachedEntry && cachedEntry.expiresAt > Date.now()) {
    return cachedEntry.payload;
  }

  if (!env.oandaConfigured) {
    const payload: InstrumentsResponse = {
      instruments: DEFAULT_INSTRUMENTS.map((inst) => ({ ...inst, available: true })),
      source: 'mock',
      oandaEnv: env.OANDA_ENV,
      fetchedAt: new Date().toISOString(),
    };
    cachedEntry = { expiresAt: Date.now() + CACHE_TTL_MS, payload };
    return payload;
  }

  const raw = await oandaClient.getAccountInstruments();
  const mapped = sortInstruments(raw.instruments.map(mapOandaInstrument));
  const source: MarketDataSource = env.OANDA_ENV === 'live' ? 'oanda-live' : 'oanda-practice';

  logger.info('Fetched OANDA account instruments', {
    count: mapped.length,
    oandaEnv: env.OANDA_ENV,
  });

  const payload: InstrumentsResponse = {
    instruments: mapped,
    source,
    oandaEnv: env.OANDA_ENV,
    fetchedAt: new Date().toISOString(),
  };

  cachedEntry = { expiresAt: Date.now() + CACHE_TTL_MS, payload };
  return payload;
}

export function clearInstrumentCache(): void {
  cachedEntry = null;
}
