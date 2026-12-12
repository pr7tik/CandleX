import type { IndicatorDefinition } from '@candlex/shared';
import { atrIndicator } from './atr';
import { bollingerBandsIndicator } from './bollingerBands';
import { emaIndicator } from './ema';
import { macdIndicator } from './macd';
import { rsiIndicator } from './rsi';
import { smaIndicator } from './sma';
import { stochasticIndicator } from './stochastic';
import { supertrendIndicator } from './supertrend';
import { vwapIndicator } from './vwap';
import { wmaIndicator } from './wma';

/**
 * All 10 optional built-in indicators.
 * IMPORTANT: None of these are enabled by default; they only load when explicitly added by the user.
 */
export const BUILTIN_INDICATORS: readonly IndicatorDefinition[] = [
  smaIndicator,
  emaIndicator,
  wmaIndicator,
  bollingerBandsIndicator,
  vwapIndicator,
  supertrendIndicator,
  rsiIndicator,
  macdIndicator,
  atrIndicator,
  stochasticIndicator,
];
