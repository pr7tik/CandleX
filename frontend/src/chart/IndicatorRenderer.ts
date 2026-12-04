import {
  AreaSeries,
  HistogramSeries,
  LineSeries,
  type AreaData,
  type HistogramData,
  type IChartApi,
  type IPaneApi,
  type ISeriesApi,
  type LineData,
  type LineWidth,
  type SeriesType,
  type Time,
  type UTCTimestamp,
} from 'lightweight-charts';
import type {
  ActiveIndicatorInstance,
  EvaluatedIndicatorResult,
  IndicatorOutput,
  IndicatorPaneType,
  IndicatorPlotStyleOverride,
  IndicatorPlotType,
} from '@candlex/shared';

interface RenderedPlotSlot {
  plotType: IndicatorPlotType;
  paneType: IndicatorPaneType;
  series: ISeriesApi<SeriesType, Time>;
}

interface InstanceRenderState {
  separatePane: IPaneApi<Time> | null;
  slots: RenderedPlotSlot[];
}

function clampLineWidth(width: number | undefined): LineWidth {
  const n = Math.round(width ?? 2);
  if (n <= 1) return 1;
  if (n === 2) return 2;
  if (n === 3) return 3;
  return 4;
}

function resolvePlotStyle(
  instance: ActiveIndicatorInstance,
  output: IndicatorOutput,
): IndicatorPlotStyleOverride {
  const override = instance.plotStyles[output.name];
  if (override) return override;
  return {
    color: output.color ?? '#38bdf8',
    lineWidth: clampLineWidth(output.lineWidth),
  };
}

export class IndicatorRenderer {
  private readonly instances = new Map<string, InstanceRenderState>();

  constructor(private readonly chart: IChartApi) {}

  syncAll(
    activeIndicators: readonly ActiveIndicatorInstance[],
    resultsByInstanceId: Record<string, EvaluatedIndicatorResult>,
  ): void {
    const activeIds = new Set(activeIndicators.map((i) => i.instanceId));

    // Remove instances no longer on chart
    for (const id of Array.from(this.instances.keys())) {
      if (!activeIds.has(id)) {
        this.removeInstance(id);
      }
    }

    for (const inst of activeIndicators) {
      if (!inst.enabled) {
        this.removeInstance(inst.instanceId);
        continue;
      }

      const result = resultsByInstanceId[inst.instanceId];
      if (!result || result.error || result.outputs.length === 0) {
        this.removeInstance(inst.instanceId);
        continue;
      }

      this.syncInstance(inst, result.outputs);
    }

    this.balancePaneHeights();
  }

  private balancePaneHeights(): void {
    const panes = this.chart.panes();
    if (panes.length <= 1) return;
    panes[0].setStretchFactor(3.4);
    for (let i = 1; i < panes.length; i += 1) {
      panes[i].setStretchFactor(1);
    }
  }

  private syncInstance(
    instance: ActiveIndicatorInstance,
    outputs: readonly IndicatorOutput[],
  ): void {
    let state = this.instances.get(instance.instanceId);
    if (!state) {
      state = { separatePane: null, slots: [] };
      this.instances.set(instance.instanceId, state);
    }

    const needsSeparatePane = outputs.some((o) => o.pane === 'separate');

    // Check if slot layout matches existing series types & pane placements
    const layoutMatches =
      state.slots.length === outputs.length &&
      state.slots.every(
        (slot, idx) =>
          slot.plotType === outputs[idx].type && slot.paneType === outputs[idx].pane,
      );

    if (!layoutMatches) {
      this.clearInstanceSeries(state);
      if (needsSeparatePane && !state.separatePane) {
        state.separatePane = this.chart.addPane(false);
      } else if (!needsSeparatePane && state.separatePane) {
        this.removeSeparatePane(state);
      }

      for (const output of outputs) {
        const style = resolvePlotStyle(instance, output);
        const series = this.createPlotSeries(output, style, state.separatePane);
        state.slots.push({
          plotType: output.type,
          paneType: output.pane,
          series,
        });
      }
    }

    // Apply latest styles & data points to each slot
    for (let i = 0; i < outputs.length; i += 1) {
      const output = outputs[i];
      const slot = state.slots[i];
      const style = resolvePlotStyle(instance, output);

      this.updatePlotOptions(slot.series, output.type, style);
      this.setPlotData(slot.series, output);
    }
  }

  private createPlotSeries(
    output: IndicatorOutput,
    style: IndicatorPlotStyleOverride,
    separatePane: IPaneApi<Time> | null,
  ): ISeriesApi<SeriesType, Time> {
    const targetPane = output.pane === 'separate' ? separatePane : this.chart.panes()[0];
    const common = {
      title: output.name,
      lastValueVisible: true,
      priceLineVisible: false,
    };

    if (output.type === 'histogram') {
      const opts = { ...common, color: style.color };
      return targetPane
        ? targetPane.addSeries(HistogramSeries, opts)
        : this.chart.addSeries(HistogramSeries, opts);
    }

    if (output.type === 'area') {
      const opts = {
        ...common,
        lineColor: style.color,
        topColor: `${style.color}40`,
        bottomColor: `${style.color}05`,
        lineWidth: style.lineWidth,
      };
      return targetPane
        ? targetPane.addSeries(AreaSeries, opts)
        : this.chart.addSeries(AreaSeries, opts);
    }

    const opts = {
      ...common,
      color: style.color,
      lineWidth: style.lineWidth,
    };
    return targetPane
      ? targetPane.addSeries(LineSeries, opts)
      : this.chart.addSeries(LineSeries, opts);
  }

  private updatePlotOptions(
    series: ISeriesApi<SeriesType, Time>,
    plotType: IndicatorPlotType,
    style: IndicatorPlotStyleOverride,
  ): void {
    if (plotType === 'histogram') {
      (series as ISeriesApi<'Histogram'>).applyOptions({ color: style.color });
      return;
    }
    if (plotType === 'area') {
      (series as ISeriesApi<'Area'>).applyOptions({
        lineColor: style.color,
        topColor: `${style.color}40`,
        bottomColor: `${style.color}05`,
        lineWidth: style.lineWidth,
      });
      return;
    }
    (series as ISeriesApi<'Line'>).applyOptions({
      color: style.color,
      lineWidth: style.lineWidth,
    });
  }

  private setPlotData(series: ISeriesApi<SeriesType, Time>, output: IndicatorOutput): void {
    if (output.type === 'histogram') {
      const data: HistogramData<UTCTimestamp>[] = output.data.map((p) => ({
        time: p.time as UTCTimestamp,
        value: p.value,
        ...(p.color ? { color: p.color } : {}),
      }));
      (series as ISeriesApi<'Histogram'>).setData(data);
      return;
    }

    if (output.type === 'area') {
      const data: AreaData<UTCTimestamp>[] = output.data.map((p) => ({
        time: p.time as UTCTimestamp,
        value: p.value,
        ...(p.color ? { lineColor: p.color } : {}),
      }));
      (series as ISeriesApi<'Area'>).setData(data);
      return;
    }

    const data: LineData<UTCTimestamp>[] = output.data.map((p) => ({
      time: p.time as UTCTimestamp,
      value: p.value,
      ...(p.color ? { color: p.color } : {}),
    }));
    (series as ISeriesApi<'Line'>).setData(data);
  }

  private clearInstanceSeries(state: InstanceRenderState): void {
    for (const slot of state.slots) {
      try {
        this.chart.removeSeries(slot.series);
      } catch {
        // Ignore if series/pane already disposed
      }
    }
    state.slots = [];
  }

  private removeSeparatePane(state: InstanceRenderState): void {
    if (!state.separatePane) return;
    try {
      const panes = this.chart.panes();
      const idx = panes.indexOf(state.separatePane);
      if (idx > 0) {
        this.chart.removePane(idx);
      }
    } catch {
      // Lightweight Charts auto-removes empty panes when preserveEmptyPane=false
    }
    state.separatePane = null;
  }

  private removeInstance(instanceId: string): void {
    const state = this.instances.get(instanceId);
    if (!state) return;
    this.clearInstanceSeries(state);
    this.removeSeparatePane(state);
    this.instances.delete(instanceId);
  }

  dispose(): void {
    for (const id of Array.from(this.instances.keys())) {
      this.removeInstance(id);
    }
  }
}
