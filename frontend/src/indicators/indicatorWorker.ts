import type { Candle, IndicatorOutput } from '@candlex/shared';
import { evaluateCompiledIndicator } from './evaluator';

export interface IndicatorWorkerRequest {
  jobId: number;
  instanceId: string;
  compiledJs: string;
  candles: Candle[];
  inputs: Record<string, number>;
}

export interface IndicatorWorkerResponse {
  jobId: number;
  instanceId: string;
  outputs: IndicatorOutput[];
  error: string | null;
  executionMs: number;
}

const workerScope = self as unknown as {
  onmessage: ((ev: MessageEvent<IndicatorWorkerRequest>) => void) | null;
  postMessage: (msg: IndicatorWorkerResponse) => void;
};

const sendResponse = workerScope.postMessage.bind(workerScope);

workerScope.onmessage = (event: MessageEvent<IndicatorWorkerRequest>) => {
  const { jobId, instanceId, compiledJs, candles, inputs } = event.data;
  const startedAt = performance.now();

  try {
    const outputs = evaluateCompiledIndicator(compiledJs, { candles, inputs });
    sendResponse({
      jobId,
      instanceId,
      outputs,
      error: null,
      executionMs: Math.round((performance.now() - startedAt) * 100) / 100,
    });
  } catch (err) {
    sendResponse({
      jobId,
      instanceId,
      outputs: [],
      error: err instanceof Error ? err.message : 'Indicator execution failed',
      executionMs: Math.round((performance.now() - startedAt) * 100) / 100,
    });
  }
};
