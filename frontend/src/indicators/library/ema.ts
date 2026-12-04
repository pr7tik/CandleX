import type { IndicatorDefinition } from '@candlex/shared';

export const emaIndicator: IndicatorDefinition = {
  id: 'builtin:ema',
  name: 'Exponential Moving Average',
  shortName: 'EMA',
  description: 'Exponentially weighted moving average giving greater weight to recent closes.',
  isBuiltin: true,
  language: 'typescript',
  inputSchema: [
    { key: 'period', label: 'Period', defaultValue: 20, min: 1, max: 500, step: 1 },
  ],
  defaultPlotStyles: {
    EMA: { color: '#f59e0b', lineWidth: 2 },
  },
  createdAt: 0,
  updatedAt: 0,
  code: `function calculate(context: IndicatorContext): IndicatorOutput {
  const { candles, inputs } = context;
  const period = Math.max(1, Math.floor(inputs.period ?? 20));
  const data: IndicatorPlotPoint[] = [];
  if (candles.length < period) {
    return { name: 'EMA', type: 'line', pane: 'overlay', color: '#f59e0b', lineWidth: 2, data };
  }

  const k = 2 / (period + 1);
  let sum = 0;
  for (let i = 0; i < period; i += 1) {
    sum += candles[i].close;
  }

  let ema = sum / period;
  data.push({ time: candles[period - 1].time, value: ema });

  for (let i = period; i < candles.length; i += 1) {
    ema = (candles[i].close - ema) * k + ema;
    data.push({ time: candles[i].time, value: ema });
  }

  return {
    name: 'EMA',
    type: 'line',
    pane: 'overlay',
    color: '#f59e0b',
    lineWidth: 2,
    data,
  };
}`,
};
