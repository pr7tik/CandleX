import type { IndicatorDefinition } from '@candlex/shared';

export const stochasticIndicator: IndicatorDefinition = {
  id: 'builtin:stochastic',
  name: 'Stochastic Oscillator',
  shortName: 'Stoch',
  description: 'Momentum oscillator comparing close price against N-period high/low range (%K and %D).',
  isBuiltin: true,
  language: 'typescript',
  inputSchema: [
    { key: 'kPeriod', label: '%K Period', defaultValue: 14, min: 2, max: 200, step: 1 },
    { key: 'smoothK', label: 'Smooth %K', defaultValue: 3, min: 1, max: 50, step: 1 },
    { key: 'dPeriod', label: '%D Period', defaultValue: 3, min: 1, max: 50, step: 1 },
  ],
  defaultPlotStyles: {
    '%K': { color: '#38bdf8', lineWidth: 2 },
    '%D': { color: '#f97316', lineWidth: 2 },
  },
  createdAt: 0,
  updatedAt: 0,
  code: `function calculate(context: IndicatorContext): IndicatorOutput[] {
  const { candles, inputs } = context;
  const kPeriod = Math.max(2, Math.floor(inputs.kPeriod ?? 14));
  const smoothK = Math.max(1, Math.floor(inputs.smoothK ?? 3));
  const dPeriod = Math.max(1, Math.floor(inputs.dPeriod ?? 3));

  const rawK: Array<{ time: number; value: number }> = [];
  for (let i = kPeriod - 1; i < candles.length; i += 1) {
    let highest = -Infinity;
    let lowest = Infinity;
    for (let j = i - kPeriod + 1; j <= i; j += 1) {
      if (candles[j].high > highest) highest = candles[j].high;
      if (candles[j].low < lowest) lowest = candles[j].low;
    }
    const span = highest - lowest;
    const val = span === 0 ? 50 : ((candles[i].close - lowest) / span) * 100;
    rawK.push({ time: candles[i].time, value: val });
  }

  const kData: IndicatorPlotPoint[] = [];
  for (let i = smoothK - 1; i < rawK.length; i += 1) {
    let sum = 0;
    for (let j = i - smoothK + 1; j <= i; j += 1) sum += rawK[j].value;
    kData.push({ time: rawK[i].time, value: sum / smoothK });
  }

  const dData: IndicatorPlotPoint[] = [];
  for (let i = dPeriod - 1; i < kData.length; i += 1) {
    let sum = 0;
    for (let j = i - dPeriod + 1; j <= i; j += 1) sum += kData[j].value;
    dData.push({ time: kData[i].time, value: sum / dPeriod });
  }

  return [
    { name: '%K', type: 'line', pane: 'separate', color: '#38bdf8', lineWidth: 2, data: kData },
    { name: '%D', type: 'line', pane: 'separate', color: '#f97316', lineWidth: 2, data: dData },
  ];
}`,
};
