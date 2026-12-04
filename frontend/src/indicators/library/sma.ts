import type { IndicatorDefinition } from '@candlex/shared';

export const smaIndicator: IndicatorDefinition = {
  id: 'builtin:sma',
  name: 'Simple Moving Average',
  shortName: 'SMA',
  description: 'Arithmetic moving average of candle closing prices over N periods.',
  isBuiltin: true,
  language: 'typescript',
  inputSchema: [
    { key: 'period', label: 'Period', defaultValue: 20, min: 1, max: 500, step: 1 },
  ],
  defaultPlotStyles: {
    SMA: { color: '#38bdf8', lineWidth: 2 },
  },
  createdAt: 0,
  updatedAt: 0,
  code: `function calculate(context: IndicatorContext): IndicatorOutput {
  const { candles, inputs } = context;
  const period = Math.max(1, Math.floor(inputs.period ?? 20));
  const data: IndicatorPlotPoint[] = [];

  let sum = 0;
  for (let i = 0; i < candles.length; i += 1) {
    sum += candles[i].close;
    if (i >= period) {
      sum -= candles[i - period].close;
    }
    if (i >= period - 1) {
      data.push({ time: candles[i].time, value: sum / period });
    }
  }

  return {
    name: 'SMA',
    type: 'line',
    pane: 'overlay',
    color: '#38bdf8',
    lineWidth: 2,
    data,
  };
}`,
};
