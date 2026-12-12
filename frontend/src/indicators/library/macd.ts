import type { IndicatorDefinition } from '@candlex/shared';

export const macdIndicator: IndicatorDefinition = {
  id: 'builtin:macd',
  name: 'MACD',
  shortName: 'MACD',
  description: 'Moving Average Convergence Divergence with MACD line, Signal line, and Histogram.',
  isBuiltin: true,
  language: 'typescript',
  inputSchema: [
    { key: 'fast', label: 'Fast Period', defaultValue: 12, min: 2, max: 100, step: 1 },
    { key: 'slow', label: 'Slow Period', defaultValue: 26, min: 3, max: 200, step: 1 },
    { key: 'signal', label: 'Signal Period', defaultValue: 9, min: 2, max: 100, step: 1 },
  ],
  defaultPlotStyles: {
    MACD: { color: '#38bdf8', lineWidth: 2 },
    Signal: { color: '#f97316', lineWidth: 2 },
    Histogram: { color: '#10b981', lineWidth: 1 },
  },
  createdAt: 0,
  updatedAt: 0,
  code: `function calculate(context: IndicatorContext): IndicatorOutput[] {
  const { candles, inputs } = context;
  const fastPeriod = Math.max(2, Math.floor(inputs.fast ?? 12));
  const slowPeriod = Math.max(fastPeriod + 1, Math.floor(inputs.slow ?? 26));
  const signalPeriod = Math.max(2, Math.floor(inputs.signal ?? 9));

  const macdData: IndicatorPlotPoint[] = [];
  const signalData: IndicatorPlotPoint[] = [];
  const histData: IndicatorPlotPoint[] = [];

  if (candles.length < slowPeriod) {
    return [
      { name: 'MACD', type: 'line', pane: 'separate', color: '#38bdf8', lineWidth: 2, data: macdData },
      { name: 'Signal', type: 'line', pane: 'separate', color: '#f97316', lineWidth: 2, data: signalData },
      { name: 'Histogram', type: 'histogram', pane: 'separate', color: '#10b981', data: histData },
    ];
  }

  const calcEma = (values: number[], period: number): Array<number | null> => {
    const out = new Array<number | null>(values.length).fill(null);
    if (values.length < period) return out;
    let sum = 0;
    for (let i = 0; i < period; i += 1) sum += values[i];
    let ema = sum / period;
    out[period - 1] = ema;
    const k = 2 / (period + 1);
    for (let i = period; i < values.length; i += 1) {
      ema = (values[i] - ema) * k + ema;
      out[i] = ema;
    }
    return out;
  };

  const closes = candles.map((c) => c.close);
  const fastEma = calcEma(closes, fastPeriod);
  const slowEma = calcEma(closes, slowPeriod);

  const macdRaw: Array<{ time: number; value: number }> = [];
  for (let i = 0; i < candles.length; i += 1) {
    if (fastEma[i] !== null && slowEma[i] !== null) {
      const val = (fastEma[i] as number) - (slowEma[i] as number);
      macdRaw.push({ time: candles[i].time, value: val });
      macdData.push({ time: candles[i].time, value: val });
    }
  }

  const signalEma = calcEma(
    macdRaw.map((m) => m.value),
    signalPeriod,
  );
  for (let i = 0; i < macdRaw.length; i += 1) {
    const sig = signalEma[i];
    if (sig !== null) {
      const hist = macdRaw[i].value - sig;
      signalData.push({ time: macdRaw[i].time, value: sig });
      histData.push({
        time: macdRaw[i].time,
        value: hist,
        color: hist >= 0 ? '#10b981' : '#ef4444',
      });
    }
  }

  return [
    { name: 'MACD', type: 'line', pane: 'separate', color: '#38bdf8', lineWidth: 2, data: macdData },
    { name: 'Signal', type: 'line', pane: 'separate', color: '#f97316', lineWidth: 2, data: signalData },
    { name: 'Histogram', type: 'histogram', pane: 'separate', color: '#10b981', data: histData },
  ];
}`,
};
