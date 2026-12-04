import type { Instrument } from '../types/market.js';

export const DEFAULT_INSTRUMENTS: readonly Instrument[] = [
  // Forex Majors & Crosses
  { id: 'EUR_USD', displayName: 'EUR/USD', category: 'forex', baseCurrency: 'EUR', quoteCurrency: 'USD', pipLocation: -4, displayPrecision: 5, aliases: ['EURUSD'] },
  { id: 'GBP_USD', displayName: 'GBP/USD', category: 'forex', baseCurrency: 'GBP', quoteCurrency: 'USD', pipLocation: -4, displayPrecision: 5, aliases: ['GBPUSD'] },
  { id: 'USD_JPY', displayName: 'USD/JPY', category: 'forex', baseCurrency: 'USD', quoteCurrency: 'JPY', pipLocation: -2, displayPrecision: 3, aliases: ['USDJPY'] },
  { id: 'AUD_USD', displayName: 'AUD/USD', category: 'forex', baseCurrency: 'AUD', quoteCurrency: 'USD', pipLocation: -4, displayPrecision: 5, aliases: ['AUDUSD'] },
  { id: 'NZD_USD', displayName: 'NZD/USD', category: 'forex', baseCurrency: 'NZD', quoteCurrency: 'USD', pipLocation: -4, displayPrecision: 5, aliases: ['NZDUSD'] },
  { id: 'USD_CAD', displayName: 'USD/CAD', category: 'forex', baseCurrency: 'USD', quoteCurrency: 'CAD', pipLocation: -4, displayPrecision: 5, aliases: ['USDCAD'] },
  { id: 'USD_CHF', displayName: 'USD/CHF', category: 'forex', baseCurrency: 'USD', quoteCurrency: 'CHF', pipLocation: -4, displayPrecision: 5, aliases: ['USDCHF'] },
  { id: 'AUD_CAD', displayName: 'AUD/CAD', category: 'forex', baseCurrency: 'AUD', quoteCurrency: 'CAD', pipLocation: -4, displayPrecision: 5, aliases: ['AUDCAD'] },
  { id: 'CAD_JPY', displayName: 'CAD/JPY', category: 'forex', baseCurrency: 'CAD', quoteCurrency: 'JPY', pipLocation: -2, displayPrecision: 3, aliases: ['CADJPY'] },
  { id: 'EUR_AUD', displayName: 'EUR/AUD', category: 'forex', baseCurrency: 'EUR', quoteCurrency: 'AUD', pipLocation: -4, displayPrecision: 5, aliases: ['EURAUD'] },
  { id: 'EUR_CAD', displayName: 'EUR/CAD', category: 'forex', baseCurrency: 'EUR', quoteCurrency: 'CAD', pipLocation: -4, displayPrecision: 5, aliases: ['EURCAD'] },
  { id: 'EUR_CHF', displayName: 'EUR/CHF', category: 'forex', baseCurrency: 'EUR', quoteCurrency: 'CHF', pipLocation: -4, displayPrecision: 5, aliases: ['EURCHF'] },
  { id: 'EUR_GBP', displayName: 'EUR/GBP', category: 'forex', baseCurrency: 'EUR', quoteCurrency: 'GBP', pipLocation: -4, displayPrecision: 5, aliases: ['EURGBP'] },
  { id: 'EUR_JPY', displayName: 'EUR/JPY', category: 'forex', baseCurrency: 'EUR', quoteCurrency: 'JPY', pipLocation: -2, displayPrecision: 3, aliases: ['EURJPY'] },
  { id: 'EUR_NZD', displayName: 'EUR/NZD', category: 'forex', baseCurrency: 'EUR', quoteCurrency: 'NZD', pipLocation: -4, displayPrecision: 5, aliases: ['EURNZD'] },
  { id: 'GBP_AUD', displayName: 'GBP/AUD', category: 'forex', baseCurrency: 'GBP', quoteCurrency: 'AUD', pipLocation: -4, displayPrecision: 5, aliases: ['GBPAUD'] },
  { id: 'GBP_CAD', displayName: 'GBP/CAD', category: 'forex', baseCurrency: 'GBP', quoteCurrency: 'CAD', pipLocation: -4, displayPrecision: 5, aliases: ['GBPCAD'] },
  { id: 'GBP_JPY', displayName: 'GBP/JPY', category: 'forex', baseCurrency: 'GBP', quoteCurrency: 'JPY', pipLocation: -2, displayPrecision: 3, aliases: ['GBPJPY'] },
  { id: 'GBP_NZD', displayName: 'GBP/NZD', category: 'forex', baseCurrency: 'GBP', quoteCurrency: 'NZD', pipLocation: -4, displayPrecision: 5, aliases: ['GBPNZD'] },
  { id: 'NZD_CAD', displayName: 'NZD/CAD', category: 'forex', baseCurrency: 'NZD', quoteCurrency: 'CAD', pipLocation: -4, displayPrecision: 5, aliases: ['NZDCAD'] },
  { id: 'NZD_JPY', displayName: 'NZD/JPY', category: 'forex', baseCurrency: 'NZD', quoteCurrency: 'JPY', pipLocation: -2, displayPrecision: 3, aliases: ['NZDJPY'] },
  { id: 'AUD_JPY', displayName: 'AUD/JPY', category: 'forex', baseCurrency: 'AUD', quoteCurrency: 'JPY', pipLocation: -2, displayPrecision: 3, aliases: ['AUDJPY'] },
  { id: 'AUD_CHF', displayName: 'AUD/CHF', category: 'forex', baseCurrency: 'AUD', quoteCurrency: 'CHF', pipLocation: -4, displayPrecision: 5, aliases: ['AUDCHF'] },
  { id: 'AUD_NZD', displayName: 'AUD/NZD', category: 'forex', baseCurrency: 'AUD', quoteCurrency: 'NZD', pipLocation: -4, displayPrecision: 5, aliases: ['AUDNZD'] },
  { id: 'CHF_JPY', displayName: 'CHF/JPY', category: 'forex', baseCurrency: 'CHF', quoteCurrency: 'JPY', pipLocation: -2, displayPrecision: 3, aliases: ['CHFJPY'] },
  { id: 'GBP_CHF', displayName: 'GBP/CHF', category: 'forex', baseCurrency: 'GBP', quoteCurrency: 'CHF', pipLocation: -4, displayPrecision: 5, aliases: ['GBPCHF'] },
  { id: 'CAD_CHF', displayName: 'CAD/CHF', category: 'forex', baseCurrency: 'CAD', quoteCurrency: 'CHF', pipLocation: -4, displayPrecision: 5, aliases: ['CADCHF'] },
  { id: 'NZD_CHF', displayName: 'NZD/CHF', category: 'forex', baseCurrency: 'NZD', quoteCurrency: 'CHF', pipLocation: -4, displayPrecision: 5, aliases: ['NZDCHF'] },
  { id: 'USD_SGD', displayName: 'USD/SGD', category: 'forex', baseCurrency: 'USD', quoteCurrency: 'SGD', pipLocation: -4, displayPrecision: 5, aliases: ['USDSGD'] },
  { id: 'EUR_SGD', displayName: 'EUR/SGD', category: 'forex', baseCurrency: 'EUR', quoteCurrency: 'SGD', pipLocation: -4, displayPrecision: 5, aliases: ['EURSGD'] },
  { id: 'GBP_SGD', displayName: 'GBP/SGD', category: 'forex', baseCurrency: 'GBP', quoteCurrency: 'SGD', pipLocation: -4, displayPrecision: 5, aliases: ['GBPSGD'] },
  { id: 'USD_CNH', displayName: 'USD/CNH', category: 'forex', baseCurrency: 'USD', quoteCurrency: 'CNH', pipLocation: -4, displayPrecision: 5, aliases: ['USDCNH'] },
  { id: 'USD_THB', displayName: 'USD/THB', category: 'forex', baseCurrency: 'USD', quoteCurrency: 'THB', pipLocation: -2, displayPrecision: 3, aliases: ['USDTHB'] },
  { id: 'USD_MXN', displayName: 'USD/MXN', category: 'forex', baseCurrency: 'USD', quoteCurrency: 'MXN', pipLocation: -4, displayPrecision: 5, aliases: ['USDMXN'] },
  { id: 'USD_HUF', displayName: 'USD/HUF', category: 'forex', baseCurrency: 'USD', quoteCurrency: 'HUF', pipLocation: -2, displayPrecision: 3, aliases: ['USDHUF'] },
  { id: 'USD_ZAR', displayName: 'USD/ZAR', category: 'forex', baseCurrency: 'USD', quoteCurrency: 'ZAR', pipLocation: -4, displayPrecision: 5, aliases: ['USDZAR'] },
  { id: 'USD_CZK', displayName: 'USD/CZK', category: 'forex', baseCurrency: 'USD', quoteCurrency: 'CZK', pipLocation: -4, displayPrecision: 5, aliases: ['USDCZK'] },

  // Metals
  { id: 'XAU_USD', displayName: 'XAU/USD', category: 'metals', baseCurrency: 'XAU', quoteCurrency: 'USD', pipLocation: -2, displayPrecision: 2, aliases: ['XAUUSD', 'GOLD'] },
  { id: 'XAG_USD', displayName: 'XAG/USD', category: 'metals', baseCurrency: 'XAG', quoteCurrency: 'USD', pipLocation: -4, displayPrecision: 4, aliases: ['XAGUSD', 'SILVER'] },

  // Indices (OANDA CFD identifiers)
  { id: 'NAS100_USD', displayName: 'NASDAQ 100', category: 'indices', baseCurrency: 'NAS100', quoteCurrency: 'USD', pipLocation: 0, displayPrecision: 1, aliases: ['NASDAQ', 'NAS100', 'NAS100USD'] },
  { id: 'SPX500_USD', displayName: 'S&P 500', category: 'indices', baseCurrency: 'SPX500', quoteCurrency: 'USD', pipLocation: 0, displayPrecision: 1, aliases: ['SP500', 'SPX500', 'SPX500USD'] },
  { id: 'US30_USD', displayName: 'US 30', category: 'indices', baseCurrency: 'US30', quoteCurrency: 'USD', pipLocation: 0, displayPrecision: 1, aliases: ['US30', 'US30USD'] },
  { id: 'DE30_EUR', displayName: 'Germany 30', category: 'indices', baseCurrency: 'DE30', quoteCurrency: 'EUR', pipLocation: 0, displayPrecision: 1, aliases: ['DE30', 'DE30EUR', 'DAX'] },
  { id: 'JP225_USD', displayName: 'Japan 225 (USD)', category: 'indices', baseCurrency: 'JP225', quoteCurrency: 'USD', pipLocation: 0, displayPrecision: 1, aliases: ['JP225', 'JP225USD'] },
  { id: 'UK100_GBP', displayName: 'UK 100', category: 'indices', baseCurrency: 'UK100', quoteCurrency: 'GBP', pipLocation: 0, displayPrecision: 1, aliases: ['UK100', 'UK100GBP', 'FTSE'] },
  { id: 'AU200_AUD', displayName: 'Australia 200', category: 'indices', baseCurrency: 'AU200', quoteCurrency: 'AUD', pipLocation: 0, displayPrecision: 1, aliases: ['AU200', 'AU200AUD'] },
  { id: 'JP225Y_JPY', displayName: 'Japan 225 (JPY)', category: 'indices', baseCurrency: 'JP225Y', quoteCurrency: 'JPY', pipLocation: 0, displayPrecision: 1, aliases: ['JP225YJPY', 'JP225Y', 'JP225JPY'] },
  { id: 'FR40_EUR', displayName: 'France 40', category: 'indices', baseCurrency: 'FR40', quoteCurrency: 'EUR', pipLocation: 0, displayPrecision: 1, aliases: ['FR40', 'FR40EUR'] },
  { id: 'US2000_USD', displayName: 'US Russ 2000', category: 'indices', baseCurrency: 'US2000', quoteCurrency: 'USD', pipLocation: -1, displayPrecision: 2, aliases: ['US2000', 'US2000USD'] },
  { id: 'HK33_HKD', displayName: 'Hong Kong 33', category: 'indices', baseCurrency: 'HK33', quoteCurrency: 'HKD', pipLocation: 0, displayPrecision: 1, aliases: ['HK33', 'HK33HKD'] },
  { id: 'SG30_SGD', displayName: 'Singapore 30', category: 'indices', baseCurrency: 'SG30', quoteCurrency: 'SGD', pipLocation: -1, displayPrecision: 2, aliases: ['SG30', 'SG30SGD'] },
  { id: 'NL25_EUR', displayName: 'Netherlands 25', category: 'indices', baseCurrency: 'NL25', quoteCurrency: 'EUR', pipLocation: -1, displayPrecision: 2, aliases: ['NL25', 'NL25EUR'] },
  { id: 'CN50_USD', displayName: 'China A50', category: 'indices', baseCurrency: 'CN50', quoteCurrency: 'USD', pipLocation: 0, displayPrecision: 1, aliases: ['CN50', 'CN50USD'] },
  { id: 'EU50_EUR', displayName: 'Europe 50', category: 'indices', baseCurrency: 'EU50', quoteCurrency: 'EUR', pipLocation: 0, displayPrecision: 1, aliases: ['EU50', 'EU50EUR'] },
  { id: 'ESPIX_EUR', displayName: 'Spain 35', category: 'indices', baseCurrency: 'ESPIX', quoteCurrency: 'EUR', pipLocation: 0, displayPrecision: 1, aliases: ['ESPIX', 'ESPIXEUR'] },
  { id: 'CH20_CHF', displayName: 'Swiss 20', category: 'indices', baseCurrency: 'CH20', quoteCurrency: 'CHF', pipLocation: 0, displayPrecision: 1, aliases: ['CH20', 'CH20CHF'] },
  { id: 'CHINAH_HKD', displayName: 'China H Shares', category: 'indices', baseCurrency: 'CHINAH', quoteCurrency: 'HKD', pipLocation: 0, displayPrecision: 1, aliases: ['CHINAH', 'CHINAHHKD'] },
] as const;

const ALIAS_LOOKUP: Record<string, string> = {
  NASDAQ: 'NAS100_USD',
  NAS100: 'NAS100_USD',
  NAS100USD: 'NAS100_USD',
  SP500: 'SPX500_USD',
  SPX500: 'SPX500_USD',
  SPX500USD: 'SPX500_USD',
  US30: 'US30_USD',
  US30USD: 'US30_USD',
  DE30: 'DE30_EUR',
  DE30EUR: 'DE30_EUR',
  DAX: 'DE30_EUR',
  JP225: 'JP225_USD',
  JP225USD: 'JP225_USD',
  UK100: 'UK100_GBP',
  UK100GBP: 'UK100_GBP',
  FTSE: 'UK100_GBP',
  AU200: 'AU200_AUD',
  AU200AUD: 'AU200_AUD',
  JP225Y: 'JP225Y_JPY',
  JP225YJPY: 'JP225Y_JPY',
  JP225JPY: 'JP225Y_JPY',
  FR40: 'FR40_EUR',
  FR40EUR: 'FR40_EUR',
  US2000: 'US2000_USD',
  US2000USD: 'US2000_USD',
  HK33: 'HK33_HKD',
  HK33HKD: 'HK33_HKD',
  SG30: 'SG30_SGD',
  SG30SGD: 'SG30_SGD',
  NL25: 'NL25_EUR',
  NL25EUR: 'NL25_EUR',
  CN50: 'CN50_USD',
  CN50USD: 'CN50_USD',
  EU50: 'EU50_EUR',
  EU50EUR: 'EU50_EUR',
  ESPIX: 'ESPIX_EUR',
  ESPIXEUR: 'ESPIX_EUR',
  CH20: 'CH20_CHF',
  CH20CHF: 'CH20_CHF',
  CHINAH: 'CHINAH_HKD',
  CHINAHHKD: 'CHINAH_HKD',
  GOLD: 'XAU_USD',
  SILVER: 'XAG_USD',
};

export function normalizeInstrumentId(raw: string): string {
  const cleaned = raw.trim().toUpperCase().replace(/\//g, '_');
  if (ALIAS_LOOKUP[cleaned]) {
    return ALIAS_LOOKUP[cleaned];
  }
  if (/^[A-Z]{6}$/.test(cleaned)) {
    return `${cleaned.slice(0, 3)}_${cleaned.slice(3)}`;
  }
  return cleaned;
}

export function findInstrumentMeta(idOrAlias: string): Instrument | undefined {
  const normalized = normalizeInstrumentId(idOrAlias);
  return DEFAULT_INSTRUMENTS.find(
    (item) => item.id === normalized || item.aliases?.includes(idOrAlias.trim().toUpperCase()),
  );
}
