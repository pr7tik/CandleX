import { useEffect, useMemo, useState } from 'react';
import {
  Code2,
  Eye,
  EyeOff,
  Layers,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { BUILTIN_INDICATORS } from '../../indicators/library';
import { useIndicatorStore } from '../../stores/useIndicatorStore';
import { ColorPaletteButton } from '../common/ColorPalettePopover';

type IndicatorTab = 'library' | 'custom' | 'active';

const LINE_WIDTHS = [1, 2, 3, 4] as const;

export function IndicatorModal() {
  const open = useIndicatorStore((s) => s.managerModalOpen);
  const setOpen = useIndicatorStore((s) => s.setManagerModalOpen);
  const customDefinitions = useIndicatorStore((s) => s.customDefinitions);
  const activeIndicators = useIndicatorStore((s) => s.activeIndicators);
  const resultsByInstanceId = useIndicatorStore((s) => s.resultsByInstanceId);

  const getDefinitionById = useIndicatorStore((s) => s.getDefinitionById);
  const addIndicatorToChart = useIndicatorStore((s) => s.addIndicatorToChart);
  const removeIndicatorFromChart = useIndicatorStore((s) => s.removeIndicatorFromChart);
  const toggleIndicatorEnabled = useIndicatorStore((s) => s.toggleIndicatorEnabled);
  const updateIndicatorInputs = useIndicatorStore((s) => s.updateIndicatorInputs);
  const updateIndicatorPlotStyle = useIndicatorStore((s) => s.updateIndicatorPlotStyle);
  const clearAllActiveIndicators = useIndicatorStore((s) => s.clearAllActiveIndicators);
  const openEditorForNew = useIndicatorStore((s) => s.openEditorForNew);
  const openEditorForDefinition = useIndicatorStore((s) => s.openEditorForDefinition);
  const deleteCustomDefinition = useIndicatorStore((s) => s.deleteCustomDefinition);

  const [tab, setTab] = useState<IndicatorTab>('library');
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, setOpen]);

  const filteredBuiltins = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return BUILTIN_INDICATORS;
    return BUILTIN_INDICATORS.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        d.shortName.toLowerCase().includes(q) ||
        d.description.toLowerCase().includes(q),
    );
  }, [query]);

  const filteredCustom = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return customDefinitions;
    return customDefinitions.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        d.description.toLowerCase().includes(q),
    );
  }, [customDefinitions, query]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/65 pt-14 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Indicators & Scripts"
    >
      <div className="w-full max-w-2xl rounded-md border border-[#242429] bg-[#0b0b0d] text-[#d1d4dc] shadow-2xl flex flex-col max-h-[82vh]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#1c1c1f] px-4 py-3">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-[#b2b5be]" />
            <h2 className="text-sm font-semibold tracking-tight text-[#e5e7eb]">
              Indicators & Custom Scripts
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                openEditorForNew();
              }}
              data-testid="new-custom-indicator-btn"
              className="inline-flex items-center gap-1 rounded bg-[#e5e7eb] px-2.5 py-1 text-xs font-medium text-black hover:bg-white"
            >
              <Code2 className="h-3.5 w-3.5" />
              New Custom Script
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded p-1 text-[#787b86] hover:bg-[#16161a] hover:text-white"
              aria-label="Close indicators modal"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Tabs & Search */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1c1c1f] px-4 py-2">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setTab('library')}
              className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                tab === 'library'
                  ? 'bg-[#1c1c21] text-white'
                  : 'text-[#787b86] hover:bg-[#16161a] hover:text-[#e5e7eb]'
              }`}
            >
              Built-in Library ({BUILTIN_INDICATORS.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('custom')}
              className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                tab === 'custom'
                  ? 'bg-[#1c1c21] text-white'
                  : 'text-[#787b86] hover:bg-[#16161a] hover:text-[#e5e7eb]'
              }`}
            >
              My Scripts ({customDefinitions.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('active')}
              className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                tab === 'active'
                  ? 'bg-[#1c1c21] text-white'
                  : 'text-[#787b86] hover:bg-[#16161a] hover:text-[#e5e7eb]'
              }`}
            >
              Active on Chart ({activeIndicators.length})
            </button>
          </div>

          {tab !== 'active' && (
            <div className="flex items-center gap-1.5 rounded border border-[#1f1f24] bg-black px-2.5 py-1 w-56">
              <Search className="h-3.5 w-3.5 text-[#63666f]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search indicators..."
                className="w-full bg-transparent text-xs text-[#e5e7eb] placeholder-[#555760] focus:outline-none"
              />
            </div>
          )}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {tab === 'library' && (
            <div className="divide-y divide-[#161619] rounded border border-[#1c1c1f] bg-black">
              {filteredBuiltins.length === 0 ? (
                <div className="py-8 text-center text-xs text-[#63666f]">
                  No matching built-in indicators.
                </div>
              ) : (
                filteredBuiltins.map((def) => {
                  const activeCount = activeIndicators.filter(
                    (i) => i.definitionId === def.id,
                  ).length;

                  return (
                    <div
                      key={def.id}
                      className="flex items-center justify-between gap-3 px-3 py-2.5 hover:bg-[#111114]"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-[#e5e7eb]">
                            {def.name}
                          </span>
                          <span className="rounded bg-[#18181c] px-1.5 py-0.5 text-[10px] font-mono-num text-[#787b86]">
                            {def.shortName}
                          </span>
                          {activeCount > 0 && (
                            <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] text-emerald-400">
                              {activeCount} active
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-[11px] text-[#787b86] truncate">
                          {def.description}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setOpen(false);
                            openEditorForDefinition(def.id, true);
                          }}
                          title="View or clone source code in Monaco IDE"
                          className="inline-flex items-center gap-1 rounded border border-[#242429] px-2 py-1 text-[11px] text-[#b2b5be] hover:bg-[#16161a] hover:text-white"
                        >
                          <Code2 className="h-3 w-3" />
                          Clone
                        </button>
                        <button
                          type="button"
                          onClick={() => addIndicatorToChart(def.id)}
                          data-testid={`add-indicator-${def.shortName.toLowerCase()}`}
                          className="inline-flex items-center gap-1 rounded bg-[#e5e7eb] px-2.5 py-1 text-[11px] font-medium text-black hover:bg-white"
                        >
                          <Plus className="h-3 w-3" />
                          Add
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {tab === 'custom' && (
            <div className="space-y-2">
              {filteredCustom.length === 0 ? (
                <div className="rounded border border-dashed border-[#242429] bg-black py-10 text-center space-y-2">
                  <p className="text-xs text-[#787b86]">
                    No saved custom indicators yet.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      openEditorForNew();
                    }}
                    className="inline-flex items-center gap-1.5 rounded bg-[#e5e7eb] px-3 py-1.5 text-xs font-medium text-black hover:bg-white"
                  >
                    <Code2 className="h-3.5 w-3.5" />
                    Write Indicator in Monaco IDE
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-[#161619] rounded border border-[#1c1c1f] bg-black">
                  {filteredCustom.map((def) => (
                    <div
                      key={def.id}
                      className="flex items-center justify-between gap-3 px-3 py-2.5 hover:bg-[#111114]"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-[#e5e7eb]">
                            {def.name}
                          </span>
                          <span className="rounded bg-[#18181c] px-1.5 py-0.5 text-[10px] uppercase text-[#b2b5be]">
                            {def.language}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-[#787b86] truncate">
                          {def.description || 'Custom sandboxed indicator'}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setOpen(false);
                            openEditorForDefinition(def.id, false);
                          }}
                          className="inline-flex items-center gap-1 rounded border border-[#242429] px-2 py-1 text-[11px] text-[#b2b5be] hover:bg-[#16161a] hover:text-white"
                        >
                          <Code2 className="h-3 w-3" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => addIndicatorToChart(def.id)}
                          className="inline-flex items-center gap-1 rounded bg-[#e5e7eb] px-2.5 py-1 text-[11px] font-medium text-black hover:bg-white"
                        >
                          <Plus className="h-3 w-3" />
                          Add
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteCustomDefinition(def.id)}
                          title="Delete saved indicator"
                          className="rounded p-1.5 text-[#787b86] hover:bg-rose-500/20 hover:text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'active' && (
            <div className="space-y-2.5">
              {activeIndicators.length === 0 ? (
                <div className="rounded border border-dashed border-[#242429] bg-black py-10 text-center text-xs text-[#63666f]">
                  No active indicators on chart. Indicators are disabled by default until added.
                </div>
              ) : (
                <>
                  {activeIndicators.map((inst) => {
                    const def = getDefinitionById(inst.definitionId);
                    const result = resultsByInstanceId[inst.instanceId];
                    const plotNames =
                      result && result.outputs.length > 0
                        ? result.outputs.map((o) => ({
                            name: o.name,
                            defaultColor: o.color ?? '#38bdf8',
                            defaultWidth: (o.lineWidth ?? 2) as 1 | 2 | 3 | 4,
                            pane: o.pane,
                          }))
                        : Object.entries(inst.plotStyles).map(([name, style]) => ({
                            name,
                            defaultColor: style.color,
                            defaultWidth: style.lineWidth,
                            pane: 'overlay' as const,
                          }));

                    return (
                      <div
                        key={inst.instanceId}
                        className="rounded border border-[#1c1c1f] bg-black p-3 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <button
                              type="button"
                              onClick={() => toggleIndicatorEnabled(inst.instanceId)}
                              title={inst.enabled ? 'Disable' : 'Enable'}
                              className="rounded p-1 text-slate-300 hover:bg-slate-800"
                            >
                              {inst.enabled ? (
                                <Eye className="h-3.5 w-3.5 text-sky-400" />
                              ) : (
                                <EyeOff className="h-3.5 w-3.5 text-slate-500" />
                              )}
                            </button>
                            <span className="text-xs font-semibold text-slate-100 truncate">
                              {def?.name ?? inst.name}
                            </span>
                            {result && !result.error && (
                              <span className="text-[10px] font-mono-num text-slate-500">
                                {result.executionMs}ms
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            {def && (
                              <button
                                type="button"
                                onClick={() => {
                                  setOpen(false);
                                  openEditorForDefinition(def.id, def.isBuiltin);
                                }}
                                className="inline-flex items-center gap-1 rounded border border-slate-700 px-2 py-0.5 text-[11px] text-slate-300 hover:bg-slate-800"
                              >
                                <Code2 className="h-3 w-3" />
                                {def.isBuiltin ? 'Clone Code' : 'Edit Code'}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => removeIndicatorFromChart(inst.instanceId)}
                              className="rounded p-1 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300"
                              title="Remove indicator"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>

                        {result?.error && (
                          <div className="rounded border border-rose-500/40 bg-rose-950/50 px-2.5 py-1.5 text-[11px] text-rose-300">
                            {result.error}
                          </div>
                        )}

                        {/* Parameters */}
                        {def && def.inputSchema.length > 0 && (
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
                            {def.inputSchema.map((field) => (
                              <label
                                key={field.key}
                                className="flex flex-col gap-1 text-[11px] text-slate-400"
                              >
                                <span>{field.label}</span>
                                <input
                                  type="number"
                                  min={field.min}
                                  max={field.max}
                                  step={field.step ?? 1}
                                  value={inst.inputs[field.key] ?? field.defaultValue}
                                  onChange={(e) => {
                                    const num = Number(e.target.value);
                                    if (Number.isFinite(num)) {
                                      updateIndicatorInputs(inst.instanceId, {
                                        [field.key]: num,
                                      });
                                    }
                                  }}
                                  className="rounded border border-slate-700 bg-slate-900 px-2 py-1 font-mono-num text-xs text-slate-100 focus:border-sky-500 focus:outline-none"
                                />
                              </label>
                            ))}
                          </div>
                        )}

                        {/* Per-Plot Color & Line Width */}
                        {plotNames.length > 0 && (
                          <div className="space-y-1.5 border-t border-slate-800/70 pt-2">
                            {plotNames.map((plot) => {
                              const currentStyle = inst.plotStyles[plot.name] ?? {
                                color: plot.defaultColor,
                                lineWidth: plot.defaultWidth,
                              };
                              return (
                                <div
                                  key={plot.name}
                                  className="flex items-center justify-between gap-2 text-[11px]"
                                >
                                  <div className="flex items-center gap-2">
                                    <ColorPaletteButton
                                      color={currentStyle.color}
                                      onChange={(color) =>
                                        updateIndicatorPlotStyle(inst.instanceId, plot.name, {
                                          color,
                                        })
                                      }
                                    />
                                    <span className="text-slate-300">{plot.name}</span>
                                    <span className="rounded bg-slate-800 px-1 py-0.5 text-[9px] uppercase text-slate-500">
                                      {plot.pane}
                                    </span>
                                  </div>

                                  <div className="flex items-center gap-0.5">
                                    {LINE_WIDTHS.map((w) => (
                                      <button
                                        key={w}
                                        type="button"
                                        onClick={() =>
                                          updateIndicatorPlotStyle(inst.instanceId, plot.name, {
                                            lineWidth: w,
                                          })
                                        }
                                        className={`rounded px-1.5 py-0.5 font-mono-num text-[10px] ${
                                          currentStyle.lineWidth === w
                                            ? 'bg-sky-500/20 text-sky-300'
                                            : 'text-slate-400 hover:bg-slate-800'
                                        }`}
                                      >
                                        {w}px
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}

                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      onClick={clearAllActiveIndicators}
                      className="text-xs text-rose-400 hover:text-rose-300"
                    >
                      Remove All Active Indicators
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
