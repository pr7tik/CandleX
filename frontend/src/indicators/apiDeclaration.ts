export const INDICATOR_API_DECLARATIONS = `
interface Candle {
  /** Unix timestamp in UTC seconds */
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  /** OANDA tick volume */
  volume: number;
  complete: boolean;
}

interface IndicatorContext {
  candles: Candle[];
  inputs: Record<string, number>;
}

type IndicatorPlotType = 'line' | 'histogram' | 'area';
type IndicatorPaneType = 'overlay' | 'separate';

interface IndicatorPlotPoint {
  time: number;
  value: number;
  color?: string;
}

interface IndicatorOutput {
  name: string;
  type: IndicatorPlotType;
  pane: IndicatorPaneType;
  color?: string;
  lineWidth?: number;
  data: IndicatorPlotPoint[];
}

/**
 * Entry point invoked inside the isolated indicator worker.
 * Return a single IndicatorOutput or an array of IndicatorOutput plots.
 */
declare function calculate(context: IndicatorContext): IndicatorOutput | IndicatorOutput[];
`;

export const DEFAULT_CUSTOM_INDICATOR_TEMPLATE = `/**
 * Custom CandleX Indicator (TypeScript / JavaScript)
 * Note: TradingView Pine Script is not natively supported; write TS/JS using IndicatorContext.
 */
function calculate(context: IndicatorContext): IndicatorOutput {
  const { candles, inputs } = context;
  const period = Math.max(1, Math.floor(inputs.period ?? 14));
  const data: IndicatorPlotPoint[] = [];

  let sum = 0;
  for (let i = 0; i < candles.length; i += 1) {
    sum += candles[i].close;
    if (i >= period) {
      sum -= candles[i - period].close;
    }
    if (i >= period - 1) {
      data.push({
        time: candles[i].time,
        value: sum / period,
      });
    }
  }

  return {
    name: \`Custom SMA (\${period})\`,
    type: 'line',
    pane: 'overlay',
    color: '#38bdf8',
    lineWidth: 2,
    data,
  };
}
`;
