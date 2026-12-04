import type {
  IndicatorContext,
  IndicatorOutput,
  IndicatorPlotPoint,
} from '@candlex/shared';

const BLOCKED_GLOBALS = [
  'window',
  'document',
  'self',
  'globalThis',
  'fetch',
  'XMLHttpRequest',
  'WebSocket',
  'EventSource',
  'importScripts',
  'navigator',
  'location',
  'indexedDB',
  'caches',
  'localStorage',
  'sessionStorage',
  'crypto',
  'Function',
  'Worker',
  'SharedWorker',
  'MessageChannel',
  'BroadcastChannel',
  'postMessage',
  'close',
  'require',
  'process',
  'module',
] as const;

function sanitizeSingleOutput(raw: unknown, index: number): IndicatorOutput {
  if (!raw || typeof raw !== 'object') {
    throw new Error(`Indicator output #${index + 1} must be an IndicatorOutput object.`);
  }

  const candidate = raw as Partial<IndicatorOutput>;
  const name =
    typeof candidate.name === 'string' && candidate.name.trim()
      ? candidate.name.trim()
      : `Plot ${index + 1}`;

  if (candidate.type !== 'line' && candidate.type !== 'histogram' && candidate.type !== 'area') {
    throw new Error(
      `Indicator output "${name}" has invalid type "${String(candidate.type)}". Expected "line", "histogram", or "area".`,
    );
  }

  if (candidate.pane !== 'overlay' && candidate.pane !== 'separate') {
    throw new Error(
      `Indicator output "${name}" has invalid pane "${String(candidate.pane)}". Expected "overlay" or "separate".`,
    );
  }

  if (!Array.isArray(candidate.data)) {
    throw new Error(`Indicator output "${name}" must provide a data array.`);
  }

  const deduped = new Map<number, IndicatorPlotPoint>();
  for (const pt of candidate.data) {
    if (!pt || typeof pt !== 'object') continue;
    const time = Number(pt.time);
    const value = Number(pt.value);
    if (!Number.isFinite(time) || !Number.isFinite(value)) continue;
    deduped.set(time, {
      time,
      value,
      ...(typeof pt.color === 'string' && pt.color ? { color: pt.color } : {}),
    });
  }

  const data = Array.from(deduped.values()).sort((a, b) => a.time - b.time);

  return {
    name,
    type: candidate.type,
    pane: candidate.pane,
    ...(typeof candidate.color === 'string' ? { color: candidate.color } : {}),
    ...(typeof candidate.lineWidth === 'number' ? { lineWidth: candidate.lineWidth } : {}),
    data,
  };
}

export function normalizeIndicatorOutputs(rawResult: unknown): IndicatorOutput[] {
  if (Array.isArray(rawResult)) {
    return rawResult.map((item, idx) => sanitizeSingleOutput(item, idx));
  }
  if (rawResult && typeof rawResult === 'object') {
    return [sanitizeSingleOutput(rawResult, 0)];
  }
  throw new Error('calculate(context) must return an IndicatorOutput or IndicatorOutput[].');
}

export function evaluateCompiledIndicator(
  compiledJs: string,
  context: IndicatorContext,
): IndicatorOutput[] {
  const exportsObj: Record<string, unknown> = {};

  // Build sandboxed wrapper where dangerous globals are shadowed to undefined
  const body = `
    'use strict';
    ${compiledJs}
    if (typeof calculate === 'function') return calculate;
    if (typeof exports.calculate === 'function') return exports.calculate;
    if (typeof exports.default === 'function') return exports.default;
    return null;
  `;

  const factory = new Function(...BLOCKED_GLOBALS, 'exports', body) as (
    ...args: unknown[]
  ) => ((ctx: IndicatorContext) => unknown) | null;

  const blockedArgs = BLOCKED_GLOBALS.map(() => undefined);
  const calculateFn = factory(...blockedArgs, exportsObj);

  if (typeof calculateFn !== 'function') {
    throw new Error('Indicator script must define a "function calculate(context)" function.');
  }

  // Provide frozen defensive copies of candles and inputs
  const safeContext: IndicatorContext = {
    candles: context.candles.map((c) => ({ ...c })),
    inputs: { ...context.inputs },
  };

  const rawResult = calculateFn(safeContext);
  return normalizeIndicatorOutputs(rawResult);
}
