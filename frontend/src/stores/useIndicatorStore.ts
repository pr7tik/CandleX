import { create } from 'zustand';
import type {
  ActiveIndicatorInstance,
  EvaluatedIndicatorResult,
  IndicatorDefinition,
  IndicatorInputSchema,
  IndicatorPlotStyleOverride,
} from '@candlex/shared';
import { BUILTIN_INDICATORS } from '../indicators/library';

export type IndicatorManagerTab = 'library' | 'active';

function buildDefaultInputs(schema: IndicatorInputSchema[]): Record<string, number> {
  const inputs: Record<string, number> = {};
  for (const field of schema) {
    inputs[field.key] = field.defaultValue;
  }
  return inputs;
}

function clonePlotStyles(
  styles: Record<string, IndicatorPlotStyleOverride>,
): Record<string, IndicatorPlotStyleOverride> {
  const copy: Record<string, IndicatorPlotStyleOverride> = {};
  for (const [k, v] of Object.entries(styles)) {
    copy[k] = { ...v };
  }
  return copy;
}

interface IndicatorState {
  /**
   * CRITICAL DEFAULT STATE: Must ALWAYS initialize empty ([]).
   * Indicators are ONLY added when explicitly enabled by the user.
   */
  activeIndicators: ActiveIndicatorInstance[];
  resultsByInstanceId: Record<string, EvaluatedIndicatorResult>;

  managerModalOpen: boolean;
  managerTab: IndicatorManagerTab;

  setManagerModalOpen: (open: boolean, tab?: IndicatorManagerTab) => void;
  setManagerTab: (tab: IndicatorManagerTab) => void;

  getDefinitionById: (definitionId: string) => IndicatorDefinition | undefined;

  addIndicatorToChart: (definitionId: string) => ActiveIndicatorInstance | null;
  removeIndicatorFromChart: (instanceId: string) => void;
  toggleIndicatorEnabled: (instanceId: string) => void;
  updateIndicatorInputs: (instanceId: string, patch: Record<string, number>) => void;
  updateIndicatorPlotStyle: (
    instanceId: string,
    plotName: string,
    patch: Partial<IndicatorPlotStyleOverride>,
  ) => void;
  setIndicatorResult: (instanceId: string, result: EvaluatedIndicatorResult) => void;
  clearAllActiveIndicators: () => void;
}

export const useIndicatorStore = create<IndicatorState>((set) => ({
  activeIndicators: [],
  resultsByInstanceId: {},

  managerModalOpen: false,
  managerTab: 'library',

  setManagerModalOpen: (managerModalOpen, tab) =>
    set((state) => ({
      managerModalOpen,
      managerTab: tab ?? (managerModalOpen ? state.managerTab : 'library'),
    })),

  setManagerTab: (managerTab) => set({ managerTab }),

  getDefinitionById: (definitionId) =>
    BUILTIN_INDICATORS.find((d) => d.id === definitionId),

  addIndicatorToChart: (definitionId) => {
    const def = BUILTIN_INDICATORS.find((d) => d.id === definitionId);
    if (!def) return null;

    const now = Date.now();
    const instanceId =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? `ind_${crypto.randomUUID()}`
        : `ind_${now}_${Math.random().toString(36).slice(2, 7)}`;

    const instance: ActiveIndicatorInstance = {
      instanceId,
      definitionId: def.id,
      name: def.shortName || def.name,
      enabled: true,
      inputs: buildDefaultInputs(def.inputSchema),
      plotStyles: clonePlotStyles(def.defaultPlotStyles),
    };

    set((state) => ({
      activeIndicators: [...state.activeIndicators, instance],
    }));

    return instance;
  },

  removeIndicatorFromChart: (instanceId) =>
    set((state) => {
      const nextActive = state.activeIndicators.filter((i) => i.instanceId !== instanceId);
      const nextResults = { ...state.resultsByInstanceId };
      delete nextResults[instanceId];
      return {
        activeIndicators: nextActive,
        resultsByInstanceId: nextResults,
      };
    }),

  toggleIndicatorEnabled: (instanceId) =>
    set((state) => ({
      activeIndicators: state.activeIndicators.map((inst) =>
        inst.instanceId === instanceId ? { ...inst, enabled: !inst.enabled } : inst,
      ),
    })),

  updateIndicatorInputs: (instanceId, patch) =>
    set((state) => ({
      activeIndicators: state.activeIndicators.map((inst) =>
        inst.instanceId === instanceId
          ? { ...inst, inputs: { ...inst.inputs, ...patch } }
          : inst,
      ),
    })),

  updateIndicatorPlotStyle: (instanceId, plotName, patch) =>
    set((state) => ({
      activeIndicators: state.activeIndicators.map((inst) => {
        if (inst.instanceId !== instanceId) return inst;
        const current = inst.plotStyles[plotName] ?? { color: '#38bdf8', lineWidth: 2 as const };
        return {
          ...inst,
          plotStyles: {
            ...inst.plotStyles,
            [plotName]: { ...current, ...patch },
          },
        };
      }),
    })),

  setIndicatorResult: (instanceId, result) =>
    set((state) => ({
      resultsByInstanceId: {
        ...state.resultsByInstanceId,
        [instanceId]: result,
      },
    })),

  clearAllActiveIndicators: () =>
    set({
      activeIndicators: [],
      resultsByInstanceId: {},
    }),
}));
