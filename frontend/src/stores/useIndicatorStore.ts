import { create } from 'zustand';
import type {
  ActiveIndicatorInstance,
  EvaluatedIndicatorResult,
  IndicatorDefinition,
  IndicatorInputSchema,
  IndicatorLanguage,
  IndicatorPlotStyleOverride,
} from '@candlex/shared';
import { BUILTIN_INDICATORS } from '../indicators/library';
import {
  createRemoteIndicator,
  deleteRemoteIndicator,
  getStoredAuthToken,
  updateRemoteIndicator,
} from '../services/apiClient';

const SERVER_UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const CUSTOM_INDICATORS_STORAGE_KEY = 'candlex.customIndicators.v1';

function loadSavedCustomIndicators(): IndicatorDefinition[] {
  try {
    const raw = localStorage.getItem(CUSTOM_INDICATORS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as IndicatorDefinition[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function persistCustomIndicators(list: IndicatorDefinition[]): void {
  try {
    localStorage.setItem(CUSTOM_INDICATORS_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage quota errors
  }
}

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
  customDefinitions: IndicatorDefinition[];
  /**
   * CRITICAL DEFAULT STATE: Must ALWAYS initialize empty ([]).
   * Indicators are ONLY added when explicitly enabled by the user.
   */
  activeIndicators: ActiveIndicatorInstance[];
  resultsByInstanceId: Record<string, EvaluatedIndicatorResult>;

  managerModalOpen: boolean;
  editorModalOpen: boolean;
  editingDefinitionId: string | null;
  editorCloneTemplate: IndicatorDefinition | null;

  setManagerModalOpen: (open: boolean) => void;
  openEditorForNew: () => void;
  openEditorForDefinition: (definitionId: string, cloneAsCustom?: boolean) => void;
  closeEditor: () => void;

  getDefinitionById: (definitionId: string) => IndicatorDefinition | undefined;

  saveCustomDefinition: (params: {
    id?: string;
    name: string;
    shortName?: string;
    description: string;
    language: IndicatorLanguage;
    code: string;
    inputSchema: IndicatorInputSchema[];
    defaultPlotStyles?: Record<string, IndicatorPlotStyleOverride>;
  }) => IndicatorDefinition;

  deleteCustomDefinition: (definitionId: string) => void;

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

export const useIndicatorStore = create<IndicatorState>((set, get) => ({
  customDefinitions: loadSavedCustomIndicators(),
  activeIndicators: [],
  resultsByInstanceId: {},

  managerModalOpen: false,
  editorModalOpen: false,
  editingDefinitionId: null,
  editorCloneTemplate: null,

  setManagerModalOpen: (managerModalOpen) => set({ managerModalOpen }),

  openEditorForNew: () =>
    set({
      editorModalOpen: true,
      editingDefinitionId: null,
      editorCloneTemplate: null,
    }),

  openEditorForDefinition: (definitionId, cloneAsCustom = false) => {
    const def = get().getDefinitionById(definitionId);
    if (!def) return;
    if (cloneAsCustom || def.isBuiltin) {
      set({
        editorModalOpen: true,
        editingDefinitionId: null,
        editorCloneTemplate: {
          ...def,
          name: `${def.name} (Custom)`,
          isBuiltin: false,
        },
      });
    } else {
      set({
        editorModalOpen: true,
        editingDefinitionId: def.id,
        editorCloneTemplate: null,
      });
    }
  },

  closeEditor: () =>
    set({
      editorModalOpen: false,
      editingDefinitionId: null,
      editorCloneTemplate: null,
    }),

  getDefinitionById: (definitionId) => {
    return (
      BUILTIN_INDICATORS.find((d) => d.id === definitionId) ??
      get().customDefinitions.find((d) => d.id === definitionId)
    );
  },

  saveCustomDefinition: ({
    id,
    name,
    shortName,
    description,
    language,
    code,
    inputSchema,
    defaultPlotStyles = {},
  }) => {
    const now = Date.now();
    const cleanName = name.trim() || 'Custom Indicator';
    const cleanShort = (shortName ?? cleanName.slice(0, 12)).trim() || cleanName;
    const existing = id ? get().customDefinitions.find((d) => d.id === id) : undefined;

    const saved: IndicatorDefinition = existing
      ? {
          ...existing,
          name: cleanName,
          shortName: cleanShort,
          description: description.trim(),
          language,
          code,
          inputSchema: inputSchema.map((s) => ({ ...s })),
          defaultPlotStyles: clonePlotStyles(
            Object.keys(defaultPlotStyles).length > 0 ? defaultPlotStyles : existing.defaultPlotStyles,
          ),
          updatedAt: now,
        }
      : {
          id:
            typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
              ? `custom:${crypto.randomUUID()}`
              : `custom:${now}_${Math.random().toString(36).slice(2, 7)}`,
          name: cleanName,
          shortName: cleanShort,
          description: description.trim(),
          isBuiltin: false,
          language,
          code,
          inputSchema: inputSchema.map((s) => ({ ...s })),
          defaultPlotStyles: clonePlotStyles(defaultPlotStyles),
          createdAt: now,
          updatedAt: now,
        };

    set((state) => {
      const nextCustom = existing
        ? state.customDefinitions.map((d) => (d.id === saved.id ? saved : d))
        : [saved, ...state.customDefinitions];
      persistCustomIndicators(nextCustom);

      // Update name/missing default inputs on active instances referencing this custom indicator
      const nextActive = state.activeIndicators.map((inst) => {
        if (inst.definitionId !== saved.id) return inst;
        const defaults = buildDefaultInputs(saved.inputSchema);
        return {
          ...inst,
          name: saved.name,
          inputs: { ...defaults, ...inst.inputs },
        };
      });

      return {
        customDefinitions: nextCustom,
        activeIndicators: nextActive,
      };
    });

    if (getStoredAuthToken() && typeof fetch === 'function') {
      const remotePayload = {
        name: saved.name.slice(0, 80),
        shortName: saved.shortName.slice(0, 20),
        description: saved.description.slice(0, 400),
        language: saved.language,
        code: saved.code,
        inputSchema: saved.inputSchema,
        defaultPlotStyles: saved.defaultPlotStyles,
      };

      if (existing && SERVER_UUID_RE.test(saved.id)) {
        void updateRemoteIndicator(saved.id, remotePayload).catch(() => {
          // Keep localStorage copy cleanly when offline or database is unconfigured
        });
      } else {
        void createRemoteIndicator(remotePayload)
          .then(({ indicator }) => {
            set((state) => {
              if (!state.customDefinitions.some((d) => d.id === saved.id)) {
                return state;
              }
              const syncedDef: IndicatorDefinition = {
                ...indicator,
                isBuiltin: false,
              };
              const nextCustom = state.customDefinitions.map((d) =>
                d.id === saved.id ? syncedDef : d,
              );
              persistCustomIndicators(nextCustom);
              const nextActive = state.activeIndicators.map((inst) =>
                inst.definitionId === saved.id ? { ...inst, definitionId: indicator.id } : inst,
              );
              return {
                customDefinitions: nextCustom,
                activeIndicators: nextActive,
                editingDefinitionId:
                  state.editingDefinitionId === saved.id ? indicator.id : state.editingDefinitionId,
              };
            });
          })
          .catch(() => {
            // Keep localStorage copy cleanly when offline or database is unconfigured
          });
      }
    }

    return saved;
  },

  deleteCustomDefinition: (definitionId) => {
    set((state) => {
      const nextCustom = state.customDefinitions.filter((d) => d.id !== definitionId);
      persistCustomIndicators(nextCustom);

      const removedIds = new Set(
        state.activeIndicators
          .filter((inst) => inst.definitionId === definitionId)
          .map((inst) => inst.instanceId),
      );
      const nextActive = state.activeIndicators.filter(
        (inst) => inst.definitionId !== definitionId,
      );
      const nextResults = { ...state.resultsByInstanceId };
      for (const rid of removedIds) {
        delete nextResults[rid];
      }

      return {
        customDefinitions: nextCustom,
        activeIndicators: nextActive,
        resultsByInstanceId: nextResults,
      };
    });

    if (getStoredAuthToken() && typeof fetch === 'function' && SERVER_UUID_RE.test(definitionId)) {
      void deleteRemoteIndicator(definitionId).catch(() => {
        // Ignore remote deletion error when offline or database is unconfigured
      });
    }
  },

  addIndicatorToChart: (definitionId) => {
    const def = get().getDefinitionById(definitionId);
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
