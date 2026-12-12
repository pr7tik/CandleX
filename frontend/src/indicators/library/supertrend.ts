import type { IndicatorDefinition } from '@candlex/shared';

export const supertrendIndicator: IndicatorDefinition = {
  id: 'builtin:supertrend',
  name: 'Supertrend',
  shortName: 'Supertrend',
  description: 'ATR-based trend-following overlay flipping between bullish support and bearish resistance.',
  isBuiltin: true,
  language: 'typescript',
  inputSchema: [
    { key: 'period', label: 'ATR Period', defaultValue: 10, min: 2, max: 100, step: 1 },
    { key: 'multiplier', label: 'Multiplier', defaultValue: 3, min: 0.5, max: 10, step: 0.1 },
  ],
  defaultPlotStyles: {
    Supertrend: { color: '#10b981', lineWidth: 2 },
  },
  createdAt: 0,
  updatedAt: 0,
  code: `function calculate(context: IndicatorContext): IndicatorOutput {
  const { candles, inputs } = context;
  const period = Math.max(2, Math.floor(inputs.period ?? 10));
  const mult = inputs.multiplier ?? 3;
  const data: IndicatorPlotPoint[] = [];

  if (candles.length <= period) {
    return { name: 'Supertrend', type: 'line', pane: 'overlay', color: '#10b981', lineWidth: 2, data };
  }

  const trs: number[] = [];
  for (let i = 0; i < candles.length; i += 1) {
    const c = candles[i];
    if (i === 0) {
      trs.push(c.high - c.low);
    } else {
      const prevClose = candles[i - 1].close;
      trs.push(Math.max(c.high - c.low, Math.abs(c.high - prevClose), Math.abs(c.low - prevClose)));
    }
  }

  let atrSum = 0;
  for (let i = 0; i < period; i += 1) atrSum += trs[i];
  let atr = atrSum / period;

  let finalUpper = 0;
  let finalLower = 0;
  let trendUp = true;

  for (let i = period; i < candles.length; i += 1) {
    atr = (atr * (period - 1) + trs[i]) / period;
    const c = candles[i];
    const prev = candles[i - 1];
    const hl2 = (c.high + c.low) / 2;
    const basicUpper = hl2 + mult * atr;
    const basicLower = hl2 - mult * atr;

    if (i === period) {
      finalUpper = basicUpper;
      finalLower = basicLower;
      trendUp = c.close >= hl2;
    } else {
      finalUpper = basicUpper < finalUpper || prev.close > finalUpper ? basicUpper : finalUpper;
      finalLower = basicLower > finalLower || prev.close < finalLower ? basicLower : finalLower;

      if (trendUp && c.close < finalLower) {
        trendUp = false;
      } else if (!trendUp && c.close > finalUpper) {
        trendUp = true;
      }
    }

    data.push({
      time: c.time,
      value: trendUp ? finalLower : finalUpper,
      color: trendUp ? '#10b981' : '#ef4444',
    });
  }

  return {
    name: 'Supertrend',
    type: 'line',
    pane: 'overlay',
    color: '#10b981',
    lineWidth: 2,
    data,
  };
}`,
};
