import type { IndicatorDefinition } from '@candlex/shared';

export const atrIndicator: IndicatorDefinition = {
  id: 'builtin:atr',
  name: 'Average True Range',
  shortName: 'ATR',
  description: 'Volatility indicator measuring average true range using Wilder smoothing.',
  isBuiltin: true,
  language: 'typescript',
  inputSchema: [
    { key: 'period', label: 'Period', defaultValue: 14, min: 1, max: 200, step: 1 },
  ],
  defaultPlotStyles: {
    ATR: { color: '#ef4444', lineWidth: 2 },
  },
  createdAt: 0,
  updatedAt: 0,
  code: `function calculate(context: IndicatorContext): IndicatorOutput {
  const { candles, inputs } = context;
  const period = Math.max(1, Math.floor(inputs.period ?? 14));
  const data: IndicatorPlotPoint[] = [];
  if (candles.length < period) {
    return { name: 'ATR', type: 'line', pane: 'separate', color: '#ef4444', lineWidth: 2, data };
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

  let sum = 0;
  for (let i = 0; i < period; i += 1) sum += trs[i];
  let atr = sum / period;
  data.push({ time: candles[period - 1].time, value: atr });

  for (let i = period; i < trs.length; i += 1) {
    atr = (atr * (period - 1) + trs[i]) / period;
    data.push({ time: candles[i].time, value: atr });
  }

  return {
    name: 'ATR',
    type: 'line',
    pane: 'separate',
    color: '#ef4444',
    lineWidth: 2,
    data,
  };
}`,
};
