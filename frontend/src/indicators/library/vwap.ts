import type { IndicatorDefinition } from '@candlex/shared';

export const vwapIndicator: IndicatorDefinition = {
  id: 'builtin:vwap',
  name: 'VWAP (Tick Volume)',
  shortName: 'VWAP',
  description: 'Session Volume Weighted Average Price (resets daily UTC using OANDA candle tick volume).',
  isBuiltin: true,
  language: 'typescript',
  inputSchema: [],
  defaultPlotStyles: {
    VWAP: { color: '#eab308', lineWidth: 2 },
  },
  createdAt: 0,
  updatedAt: 0,
  code: `function calculate(context: IndicatorContext): IndicatorOutput {
  const { candles } = context;
  const data: IndicatorPlotPoint[] = [];

  let currentDay = -1;
  let cumPV = 0;
  let cumVol = 0;

  for (let i = 0; i < candles.length; i += 1) {
    const c = candles[i];
    const dayBucket = Math.floor(c.time / 86400);
    if (dayBucket !== currentDay) {
      currentDay = dayBucket;
      cumPV = 0;
      cumVol = 0;
    }

    const typicalPrice = (c.high + c.low + c.close) / 3;
    const tickVol = Math.max(1, c.volume);
    cumPV += typicalPrice * tickVol;
    cumVol += tickVol;

    data.push({
      time: c.time,
      value: cumPV / cumVol,
    });
  }

  return {
    name: 'VWAP',
    type: 'line',
    pane: 'overlay',
    color: '#eab308',
    lineWidth: 2,
    data,
  };
}`,
};
