import * as monaco from 'monaco-editor';
import editorWorker from 'monaco-editor/editor/editor.worker.js?worker';
import tsWorker from 'monaco-editor/language/typescript/ts.worker.js?worker';
import { loader } from '@monaco-editor/react';

let configured = false;

/**
 * Configures @monaco-editor/react to use the locally bundled monaco-editor
 * and dedicated Vite Web Workers instead of fetching scripts from a public CDN.
 */
export function ensureLocalMonacoConfigured(): void {
  if (configured || typeof window === 'undefined') return;
  configured = true;

  const globalScope = self as unknown as {
    MonacoEnvironment?: {
      getWorker: (workerId: string, label: string) => Worker;
    };
  };

  globalScope.MonacoEnvironment = {
    getWorker(_workerId: string, label: string) {
      if (label === 'typescript' || label === 'javascript') {
        return new tsWorker();
      }
      return new editorWorker();
    },
  };

  loader.config({ monaco });
}

ensureLocalMonacoConfigured();
