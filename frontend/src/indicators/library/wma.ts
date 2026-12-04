import type { IndicatorDefinition } from '@candlex/shared';

export const wmaIndicator: IndicatorDefinition = {
  id: 'builtin:wma',
  name: 'Weighted Moving Average',
  shortName: 'WMA',
  description: 'Linearly weighted moving average placing higher weight on newer bars.',
  isBuiltin: true,
  language: 'typescript',
  inputSchema: [
    { key: 'period', label: 'Period', defaultValue: 20, min: 1, max: 500, step: 1 },
  ],
  defaultPlotStyles: {
    WMA: { color: '#a855f7', lineWidth: 2 },
  },
  createdAt: 0,
  updatedAt: 0,
  code: `function calculate(context: IndicatorContext): IndicatorOutput {
  const { candles, inputs } = context;
  const period = Math.max(1, Math.floor(inputs.period ?? 20));
  const data: IndicatorPlotPoint[] = [];
  const denom = (period * (period + 1)) / 2;

  for (let i = period - 1; i < candles.length; i += 1) {
    let weightedSum = 0;
    for (let w = 0; w < period; w += 1) {
      weightedSum += candles[i - period + 1 + w].close * (w + 1);
    }
    data.push({ time: candles[i].time, value: weightedSum / denom });
  }

  return {
    name: 'WMA',
    type: 'line',
    pane: 'overlay',
    color: '#a855f7',
    lineWidth: 2,
    data,
  };
}`,
};
