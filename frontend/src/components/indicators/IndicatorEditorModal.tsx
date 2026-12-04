import { useEffect, useRef, useState } from 'react';
import Editor, { type Monaco } from '@monaco-editor/react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Play,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import type { IndicatorInputSchema, IndicatorLanguage } from '@candlex/shared';
import {
  DEFAULT_CUSTOM_INDICATOR_TEMPLATE,
  INDICATOR_API_DECLARATIONS,
} from '../../indicators/apiDeclaration';
import { indicatorExecutionService } from '../../indicators/indicatorService';
import { useChartStore } from '../../stores/useChartStore';
import { useIndicatorStore } from '../../stores/useIndicatorStore';
import { useMarketStore } from '../../stores/useMarketStore';

const DEFAULT_INPUTS: IndicatorInputSchema[] = [
  { key: 'period', label: 'Period', defaultValue: 14, min: 1, max: 500, step: 1 },
];

export function IndicatorEditorModal() {
  const open = useIndicatorStore((s) => s.editorModalOpen);
  const editingDefinitionId = useIndicatorStore((s) => s.editingDefinitionId);
  const editorCloneTemplate = useIndicatorStore((s) => s.editorCloneTemplate);
  const getDefinitionById = useIndicatorStore((s) => s.getDefinitionById);
  const closeEditor = useIndicatorStore((s) => s.closeEditor);
  const saveCustomDefinition = useIndicatorStore((s) => s.saveCustomDefinition);
  const addIndicatorToChart = useIndicatorStore((s) => s.addIndicatorToChart);

  const theme = useChartStore((s) => s.settings.theme);
  const candles = useMarketStore((s) => s.candles);

  const [name, setName] = useState('Custom Indicator');
  const [description, setDescription] = useState('');
  const [language, setLanguage] = useState<IndicatorLanguage>('typescript');
  const [code, setCode] = useState(DEFAULT_CUSTOM_INDICATOR_TEMPLATE);
  const [inputSchema, setInputSchema] = useState<IndicatorInputSchema[]>(DEFAULT_INPUTS);
  const [docsOpen, setDocsOpen] = useState(true);

  const [testStatus, setTestStatus] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [runningTest, setRunningTest] = useState(false);
  const [monacoReady, setMonacoReady] = useState(false);
  const justSavedRef = useRef(false);

  useEffect(() => {
    if (!open || monacoReady) return;
    let active = true;
    void import('../../indicators/monacoSetup').then(() => {
      if (active) setMonacoReady(true);
    });
    return () => {
      active = false;
    };
  }, [open, monacoReady]);

  useEffect(() => {
    if (!open) {
      justSavedRef.current = false;
      setTestStatus(null);
      return;
    }

    if (justSavedRef.current) {
      justSavedRef.current = false;
      return;
    }

    const existing = editingDefinitionId
      ? getDefinitionById(editingDefinitionId)
      : editorCloneTemplate;

    if (existing) {
      setName(existing.name);
      setDescription(existing.description);
      setLanguage(existing.language);
      setCode(existing.code);
      setInputSchema(existing.inputSchema.map((i) => ({ ...i })));
    } else {
      setName('Custom SMA');
      setDescription('User custom indicator');
      setLanguage('typescript');
      setCode(DEFAULT_CUSTOM_INDICATOR_TEMPLATE);
      setInputSchema(DEFAULT_INPUTS.map((i) => ({ ...i })));
    }
    setTestStatus(null);
  }, [open, editingDefinitionId, editorCloneTemplate, getDefinitionById]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeEditor();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, closeEditor]);

  if (!open) return null;

  const handleMonacoBeforeMount = (monaco: Monaco) => {
    monaco.languages.typescript.typescriptDefaults.setCompilerOptions({
      target: monaco.languages.typescript.ScriptTarget.ES2022,
      allowNonTsExtensions: true,
      noLib: false,
    });
    monaco.languages.typescript.typescriptDefaults.addExtraLib(
      INDICATOR_API_DECLARATIONS,
      'ts:candlex/indicator-api.d.ts',
    );
  };

  const buildInputsMap = (): Record<string, number> => {
    const out: Record<string, number> = {};
    for (const item of inputSchema) {
      if (item.key.trim()) {
        out[item.key.trim()] = item.defaultValue;
      }
    }
    return out;
  };

  const handleTestRun = async (): Promise<boolean> => {
    setRunningTest(true);
    setTestStatus(null);
    const res = await indicatorExecutionService.runIndicator({
      instanceId: '__editor_test__',
      language,
      code,
      candles,
      inputs: buildInputsMap(),
    });
    setRunningTest(false);

    if (res.error) {
      setTestStatus({ ok: false, message: res.error });
      return false;
    }

    const totalPoints = res.outputs.reduce((acc, o) => acc + o.data.length, 0);
    setTestStatus({
      ok: true,
      message: `Passed · ${res.outputs.length} plot(s) · ${totalPoints} points in ${res.executionMs}ms`,
    });
    return true;
  };

  const handleSave = async (andAddToChart: boolean) => {
    const passed = await handleTestRun();
    if (!passed) return;

    const saved = saveCustomDefinition({
      id: editingDefinitionId ?? undefined,
      name,
      description,
      language,
      code,
      inputSchema: inputSchema.filter((i) => i.key.trim().length > 0),
    });

    if (andAddToChart) {
      addIndicatorToChart(saved.id);
      closeEditor();
    } else {
      justSavedRef.current = true;
      useIndicatorStore.setState({
        editingDefinitionId: saved.id,
        editorCloneTemplate: null,
      });
      setTestStatus({
        ok: true,
        message: `Saved "${saved.name}" cleanly`,
      });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Custom Indicator Monaco Editor"
    >
      <div className="flex h-[88vh] w-full max-w-5xl flex-col rounded-md border border-[#242429] bg-[#0b0b0d] text-[#d1d4dc] shadow-2xl overflow-hidden">
        {/* Top Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1c1c1f] px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Indicator Name"
              className="w-48 rounded border border-[#242429] bg-black px-2.5 py-1 text-xs font-semibold text-[#e5e7eb] focus:border-[#4b4b55] focus:outline-none"
            />
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short description..."
              className="w-60 rounded border border-[#242429] bg-black px-2.5 py-1 text-xs text-[#b2b5be] focus:border-[#4b4b55] focus:outline-none"
            />
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as IndicatorLanguage)}
              className="rounded border border-[#242429] bg-black px-2 py-1 text-xs text-[#e5e7eb] focus:border-[#4b4b55] focus:outline-none"
            >
              <option value="typescript">TypeScript</option>
              <option value="javascript">JavaScript</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDocsOpen((v) => !v)}
              className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-xs ${
                docsOpen
                  ? 'border-[#e5e7eb]/40 bg-[#1c1c21] text-white'
                  : 'border-[#242429] text-[#b2b5be] hover:bg-[#16161a]'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              API Docs
            </button>
            <button
              type="button"
              onClick={closeEditor}
              className="rounded p-1 text-[#787b86] hover:bg-[#16161a] hover:text-white"
              aria-label="Close editor"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Input Parameters Schema Strip */}
        <div className="flex flex-wrap items-center gap-2 border-b border-[#1c1c1f] bg-black px-4 py-1.5 text-[11px]">
          <span className="font-semibold text-[#787b86]">Inputs:</span>
          {inputSchema.map((item, idx) => (
            <div
              key={`${item.key}-${idx}`}
              className="flex items-center gap-1 rounded border border-[#242429] bg-[#0b0b0d] px-1.5 py-0.5"
            >
              <input
                type="text"
                value={item.key}
                onChange={(e) => {
                  const next = inputSchema.slice();
                  next[idx] = { ...item, key: e.target.value, label: e.target.value };
                  setInputSchema(next);
                }}
                placeholder="key"
                className="w-16 bg-transparent font-mono-num text-[11px] text-sky-300 focus:outline-none"
              />
              <span className="text-slate-600">=</span>
              <input
                type="number"
                value={item.defaultValue}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (!Number.isFinite(val)) return;
                  const next = inputSchema.slice();
                  next[idx] = { ...item, defaultValue: val };
                  setInputSchema(next);
                }}
                className="w-14 bg-transparent font-mono-num text-[11px] text-slate-200 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setInputSchema(inputSchema.filter((_, i) => i !== idx))}
                className="text-slate-500 hover:text-rose-400"
                title="Remove input"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              setInputSchema([
                ...inputSchema,
                {
                  key: `param${inputSchema.length + 1}`,
                  label: `Param ${inputSchema.length + 1}`,
                  defaultValue: 10,
                },
              ])
            }
            className="inline-flex items-center gap-1 rounded border border-slate-700 px-1.5 py-0.5 text-[10px] text-slate-300 hover:bg-slate-800"
          >
            <Plus className="h-3 w-3" />
            Add Input
          </button>
        </div>

        {/* Main Editor + Optional Docs Sidebar */}
        <div className="flex flex-1 min-h-0 overflow-hidden">
          <div className="flex-1 min-w-0">
            {monacoReady ? (
              <Editor
                height="100%"
                language={language}
                theme={theme === 'dark' ? 'vs-dark' : 'vs'}
                value={code}
                onChange={(val) => setCode(val ?? '')}
                beforeMount={handleMonacoBeforeMount}
                options={{
                  minimap: { enabled: false },
                  fontSize: 13,
                  tabSize: 2,
                  automaticLayout: true,
                  scrollBeyondLastLine: false,
                  wordWrap: 'on',
                }}
              />
            ) : (
              <div className="flex h-full items-center justify-center bg-[#0b0b0d] text-xs text-[#787b86]">
                Loading Monaco TypeScript editor...
              </div>
            )}
          </div>

          {docsOpen && (
            <aside className="w-80 shrink-0 border-l border-[#1c1c1f] bg-black p-3 overflow-y-auto text-[11px] space-y-3 text-[#b2b5be]">
              <div>
                <h3 className="font-semibold text-[#e5e7eb] mb-1">Indicator API</h3>
                <p className="text-[#787b86]">
                  Define <code className="text-[#e5e7eb]">function calculate(context)</code> and
                  return an <code className="text-[#e5e7eb]">IndicatorOutput</code> or an array for
                  multi-plot indicators.
                </p>
              </div>

              <div className="rounded border border-[#1c1c1f] bg-[#0b0b0d] p-2 font-mono-num text-[10px] space-y-1 text-[#b2b5be]">
                <div className="text-sky-300">interface IndicatorContext &#123;</div>
                <div className="pl-2">candles: Candle[];</div>
                <div className="pl-2">inputs: Record&lt;string, number&gt;;</div>
                <div className="text-sky-300">&#125;</div>
                <div className="pt-1 text-sky-300">interface IndicatorOutput &#123;</div>
                <div className="pl-2">name: string;</div>
                <div className="pl-2">type: &apos;line&apos; | &apos;histogram&apos; | &apos;area&apos;;</div>
                <div className="pl-2">pane: &apos;overlay&apos; | &apos;separate&apos;;</div>
                <div className="pl-2">color?: string;</div>
                <div className="pl-2">lineWidth?: number;</div>
                <div className="pl-2">data: Array&lt;&#123; time: number; value: number; color?: string &#125;&gt;;</div>
                <div className="text-sky-300">&#125;</div>
              </div>

              <div>
                <h4 className="font-semibold text-slate-200 mb-1">Sandbox Security</h4>
                <p className="text-slate-400">
                  Scripts compile and execute inside an isolated Web Worker with a 2-second timeout
                  guard. DOM, storage, and network APIs (<code className="text-slate-300">window</code>,{' '}
                  <code className="text-slate-300">fetch</code>, <code className="text-slate-300">WebSocket</code>) are blocked.
                </p>
              </div>

              <div className="rounded border border-amber-500/30 bg-amber-500/10 p-2 text-amber-200/90">
                <strong className="block text-amber-300">Pine Script Note</strong>
                TradingView Pine Script cannot execute natively on Lightweight Charts. Write
                TypeScript or JavaScript here; the compiler layer stays modular for future Pine
                transpilation support.
              </div>
            </aside>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#1c1c1f] px-4 py-2.5">
          <div className="flex items-center gap-2 min-w-0 text-xs">
            {testStatus && (
              <span
                className={`inline-flex items-center gap-1.5 truncate ${
                  testStatus.ok ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {testStatus.ok ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                ) : (
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                )}
                <span className="truncate">{testStatus.message}</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={runningTest}
              onClick={() => void handleTestRun()}
              className="inline-flex items-center gap-1 rounded border border-[#242429] px-2.5 py-1 text-xs text-[#e5e7eb] hover:bg-[#16161a] disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5 text-emerald-400" />
              {runningTest ? 'Running...' : 'Test Run'}
            </button>
            <button
              type="button"
              disabled={runningTest}
              onClick={() => void handleSave(false)}
              className="inline-flex items-center gap-1 rounded border border-[#242429] px-2.5 py-1 text-xs text-[#e5e7eb] hover:bg-[#16161a] disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              Save
            </button>
            <button
              type="button"
              disabled={runningTest}
              onClick={() => void handleSave(true)}
              data-testid="save-and-add-indicator-btn"
              className="inline-flex items-center gap-1 rounded bg-[#e5e7eb] px-3 py-1 text-xs font-medium text-black hover:bg-white disabled:opacity-50"
            >
              Save & Add to Chart
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
