import type { IndicatorDefinition } from '@candlex/shared';

export const rsiIndicator: IndicatorDefinition = {
  id: 'builtin:rsi',
  name: 'Relative Strength Index',
  shortName: 'RSI',
  description: 'Momentum oscillator (0–100) using Wilder smoothed average gains and losses.',
  isBuiltin: true,
  language: 'typescript',
  inputSchema: [
    { key: 'period', label: 'Period', defaultValue: 14, min: 2, max: 200, step: 1 },
  ],
  defaultPlotStyles: {
    RSI: { color: '#c084fc', lineWidth: 2 },
  },
  createdAt: 0,
  updatedAt: 0,
  code: `function calculate(context: IndicatorContext): IndicatorOutput {
  const { candles, inputs } = context;
  const period = Math.max(2, Math.floor(inputs.period ?? 14));
  const data: IndicatorPlotPoint[] = [];

  if (candles.length <= period) {
    return { name: 'RSI', type: 'line', pane: 'separate', color: '#c084fc', lineWidth: 2, data };
  }

  let gainSum = 0;
  let lossSum = 0;
  for (let i = 1; i <= period; i += 1) {
    const diff = candles[i].close - candles[i - 1].close;
    if (diff >= 0) gainSum += diff;
    else lossSum -= diff;
  }

  let avgGain = gainSum / period;
  let avgLoss = lossSum / period;
  const firstRsi = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  data.push({ time: candles[period].time, value: firstRsi });

  for (let i = period + 1; i < candles.length; i += 1) {
    const diff = candles[i].close - candles[i - 1].close;
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? -diff : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
    const rsi = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
    data.push({ time: candles[i].time, value: rsi });
  }

  return {
    name: 'RSI',
    type: 'line',
    pane: 'separate',
    color: '#c084fc',
    lineWidth: 2,
    data,
  };
}`,
};
