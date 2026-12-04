import { Code2, Eye, EyeOff, Settings2, X } from 'lucide-react';
import { findInstrumentMeta } from '@candlex/shared';
import { useChartStore } from '../../stores/useChartStore';
import { useIndicatorStore } from '../../stores/useIndicatorStore';
import { useMarketStore } from '../../stores/useMarketStore';

export function IndicatorLegend() {
  const instrumentId = useChartStore((s) => s.instrumentId);
  const theme = useChartStore((s) => s.settings.theme);
  const instruments = useMarketStore((s) => s.instruments);

  const activeIndicators = useIndicatorStore((s) => s.activeIndicators);
  const resultsByInstanceId = useIndicatorStore((s) => s.resultsByInstanceId);
  const getDefinitionById = useIndicatorStore((s) => s.getDefinitionById);
  const toggleIndicatorEnabled = useIndicatorStore((s) => s.toggleIndicatorEnabled);
  const removeIndicatorFromChart = useIndicatorStore((s) => s.removeIndicatorFromChart);
  const setManagerModalOpen = useIndicatorStore((s) => s.setManagerModalOpen);
  const openEditorForDefinition = useIndicatorStore((s) => s.openEditorForDefinition);

  if (activeIndicators.length === 0) return null;

  const meta = instruments.find((i) => i.id === instrumentId) ?? findInstrumentMeta(instrumentId);
  const precision = meta?.displayPrecision ?? 5;
  const mutedText = theme === 'dark' ? 'text-[#787b86]' : 'text-slate-600';
  const mainText = theme === 'dark' ? 'text-[#e5e7eb]' : 'text-slate-800';

  return (
    <div
      data-testid="indicator-legend"
      className="pointer-events-none flex flex-col items-start gap-1"
    >
      {activeIndicators.map((inst) => {
        const def = getDefinitionById(inst.definitionId);
        const result = resultsByInstanceId[inst.instanceId];
        const inputsLabel = Object.values(inst.inputs).join(', ');
        const displayTitle = inputsLabel ? `${inst.name} (${inputsLabel})` : inst.name;

        const firstOutput = result?.outputs[0];
        const primaryColor =
          (firstOutput && inst.plotStyles[firstOutput.name]?.color) ??
          firstOutput?.color ??
          Object.values(inst.plotStyles)[0]?.color ??
          '#38bdf8';

        const lastValues =
          inst.enabled && result && !result.error
            ? result.outputs
                .map((out) => {
                  const last = out.data[out.data.length - 1];
                  if (!last) return null;
                  const c = inst.plotStyles[out.name]?.color ?? out.color ?? '#38bdf8';
                  return { name: out.name, value: last.value, color: c };
                })
                .filter((x): x is { name: string; value: number; color: string } => x !== null)
            : [];

        return (
          <div
            key={inst.instanceId}
            className="pointer-events-auto group flex items-center gap-2 rounded px-2 py-0.5 text-[11px] backdrop-blur-[2px]"
            style={{
              backgroundColor:
                theme === 'dark' ? 'rgba(0, 0, 0, 0.72)' : 'rgba(255, 255, 255, 0.8)',
            }}
          >
            <span
              className="h-2 w-2 rounded-full shrink-0"
              style={{ backgroundColor: inst.enabled ? primaryColor : '#64748b' }}
            />
            <span
              className={`font-medium ${inst.enabled ? mainText : `${mutedText} line-through`}`}
            >
              {displayTitle}
            </span>

            {result?.error ? (
              <span className="text-[10px] text-rose-400" title={result.error}>
                Error: {result.error}
              </span>
            ) : (
              <div className="flex items-center gap-1.5 font-mono-num text-[10px]">
                {lastValues.map((lv) => (
                  <span key={lv.name} style={{ color: lv.color }}>
                    {lastValues.length > 1 ? `${lv.name}: ` : ''}
                    {lv.value.toFixed(Math.min(precision, 4))}
                  </span>
                ))}
              </div>
            )}

            <div className="flex items-center gap-0.5 opacity-75 group-hover:opacity-100">
              <button
                type="button"
                onClick={() => toggleIndicatorEnabled(inst.instanceId)}
                title={inst.enabled ? 'Disable indicator' : 'Enable indicator'}
                className="rounded p-0.5 text-[#787b86] hover:bg-[#1c1c21] hover:text-white"
              >
                {inst.enabled ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
              </button>
              <button
                type="button"
                onClick={() => setManagerModalOpen(true)}
                title="Configure indicator inputs & colors"
                className="rounded p-0.5 text-[#787b86] hover:bg-[#1c1c21] hover:text-white"
              >
                <Settings2 className="h-3 w-3" />
              </button>
              {def && (
                <button
                  type="button"
                  onClick={() => openEditorForDefinition(def.id)}
                  title={def.isBuiltin ? 'View / Clone in Monaco IDE' : 'Edit script in Monaco IDE'}
                  className="rounded p-0.5 text-[#787b86] hover:bg-[#1c1c21] hover:text-white"
                >
                  <Code2 className="h-3 w-3" />
                </button>
              )}
              <button
                type="button"
                onClick={() => removeIndicatorFromChart(inst.instanceId)}
                title="Remove indicator"
                className="rounded p-0.5 text-[#787b86] hover:bg-rose-500/20 hover:text-rose-300"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
