import type {
  Candle,
  EvaluatedIndicatorResult,
  IndicatorLanguage,
} from '@candlex/shared';
import { compileIndicatorCode } from './compiler';
import type { IndicatorWorkerRequest, IndicatorWorkerResponse } from './indicatorWorker';

const EXECUTION_TIMEOUT_MS = 2000;

interface PendingJob {
  instanceId: string;
  startedAt: number;
  timer: number;
  resolve: (result: EvaluatedIndicatorResult) => void;
}

class IndicatorExecutionService {
  private worker: Worker | null = null;
  private nextJobId = 1;
  private readonly pendingJobs = new Map<number, PendingJob>();

  private ensureWorker(): Worker {
    if (this.worker) return this.worker;

    const worker = new Worker(new URL('./indicatorWorker.ts', import.meta.url), {
      type: 'module',
    });

    worker.onmessage = (event: MessageEvent<IndicatorWorkerResponse>) => {
      const { jobId, instanceId, outputs, error, executionMs } = event.data;
      const pending = this.pendingJobs.get(jobId);
      if (!pending) return;

      window.clearTimeout(pending.timer);
      this.pendingJobs.delete(jobId);

      pending.resolve({
        instanceId,
        outputs,
        error,
        executionMs,
      });
    };

    worker.onerror = (event: ErrorEvent) => {
      const message = event.message || 'Indicator Web Worker crashed';
      this.resetWorkerWithError(message);
    };

    this.worker = worker;
    return worker;
  }

  private resetWorkerWithError(errorMessage: string): void {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }

    for (const [jobId, pending] of this.pendingJobs.entries()) {
      window.clearTimeout(pending.timer);
      this.pendingJobs.delete(jobId);
      pending.resolve({
        instanceId: pending.instanceId,
        outputs: [],
        error: errorMessage,
        executionMs: Math.round(performance.now() - pending.startedAt),
      });
    }
  }

  async runIndicator(params: {
    instanceId: string;
    language: IndicatorLanguage;
    code: string;
    candles: Candle[];
    inputs: Record<string, number>;
  }): Promise<EvaluatedIndicatorResult> {
    const startedAt = performance.now();

    let compiledJs: string;
    try {
      compiledJs = await compileIndicatorCode(params.language, params.code);
    } catch (err) {
      return {
        instanceId: params.instanceId,
        outputs: [],
        error: err instanceof Error ? err.message : 'Failed to compile indicator',
        executionMs: Math.round((performance.now() - startedAt) * 100) / 100,
      };
    }

    if (params.candles.length === 0) {
      return {
        instanceId: params.instanceId,
        outputs: [],
        error: null,
        executionMs: 0,
      };
    }

    const worker = this.ensureWorker();
    const jobId = this.nextJobId++;

    return new Promise<EvaluatedIndicatorResult>((resolve) => {
      const timer = window.setTimeout(() => {
        if (!this.pendingJobs.has(jobId)) return;
        this.resetWorkerWithError(
          `Execution timed out after ${EXECUTION_TIMEOUT_MS}ms (possible infinite loop).`,
        );
      }, EXECUTION_TIMEOUT_MS);

      this.pendingJobs.set(jobId, {
        instanceId: params.instanceId,
        startedAt,
        timer,
        resolve,
      });

      const payload: IndicatorWorkerRequest = {
        jobId,
        instanceId: params.instanceId,
        compiledJs,
        candles: params.candles,
        inputs: params.inputs,
      };

      worker.postMessage(payload);
    });
  }

  dispose(): void {
    this.resetWorkerWithError('Indicator worker disposed');
  }
}

export const indicatorExecutionService = new IndicatorExecutionService();
