import type { IndicatorDefinition } from '@candlex/shared';

export const bollingerBandsIndicator: IndicatorDefinition = {
  id: 'builtin:bollinger_bands',
  name: 'Bollinger Bands',
  shortName: 'BB',
  description: 'Volatility bands plotted at ±K standard deviations around an N-period SMA.',
  isBuiltin: true,
  language: 'typescript',
  inputSchema: [
    { key: 'period', label: 'Period', defaultValue: 20, min: 2, max: 200, step: 1 },
    { key: 'stdDev', label: 'Std Dev', defaultValue: 2, min: 0.5, max: 5, step: 0.1 },
  ],
  defaultPlotStyles: {
    Upper: { color: '#38bdf8', lineWidth: 1 },
    Basis: { color: '#f59e0b', lineWidth: 1 },
    Lower: { color: '#38bdf8', lineWidth: 1 },
  },
  createdAt: 0,
  updatedAt: 0,
  code: `function calculate(context: IndicatorContext): IndicatorOutput[] {
  const { candles, inputs } = context;
  const period = Math.max(2, Math.floor(inputs.period ?? 20));
  const mult = inputs.stdDev ?? 2;

  const upper: IndicatorPlotPoint[] = [];
  const basis: IndicatorPlotPoint[] = [];
  const lower: IndicatorPlotPoint[] = [];

  for (let i = period - 1; i < candles.length; i += 1) {
    let sum = 0;
    for (let j = i - period + 1; j <= i; j += 1) {
      sum += candles[j].close;
    }
    const mean = sum / period;

    let sqSum = 0;
    for (let j = i - period + 1; j <= i; j += 1) {
      const diff = candles[j].close - mean;
      sqSum += diff * diff;
    }
    const sd = Math.sqrt(sqSum / period);

    const t = candles[i].time;
    basis.push({ time: t, value: mean });
    upper.push({ time: t, value: mean + mult * sd });
    lower.push({ time: t, value: mean - mult * sd });
  }

  return [
    { name: 'Upper', type: 'line', pane: 'overlay', color: '#38bdf8', lineWidth: 1, data: upper },
    { name: 'Basis', type: 'line', pane: 'overlay', color: '#f59e0b', lineWidth: 1, data: basis },
    { name: 'Lower', type: 'line', pane: 'overlay', color: '#38bdf8', lineWidth: 1, data: lower },
  ];
}`,
};
