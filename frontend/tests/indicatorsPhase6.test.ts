import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Candle } from '@candlex/shared';
import { compileIndicatorCode } from '../src/indicators/compiler';
import { evaluateCompiledIndicator } from '../src/indicators/evaluator';
import { BUILTIN_INDICATORS } from '../src/indicators/library';
import { useIndicatorStore } from '../src/stores/useIndicatorStore';

function buildTestCandles(count = 60): Candle[] {
  const candles: Candle[] = [];
  const start = 1700000000;
  let price = 100;
  for (let i = 0; i < count; i += 1) {
    const wave = Math.sin(i * 0.25) * 2.5 + (i % 5 === 0 ? 1.2 : -0.4);
    const open = price;
    const close = Math.max(10, open + wave);
    const high = Math.max(open, close) + 0.8;
    const low = Math.min(open, close) - 0.8;
    candles.push({
      time: start + i * 3600,
      open,
      high,
      low,
      close,
      volume: 100 + i * 5,
      complete: true,
    });
    price = close;
  }
  return candles;
}

describe('Phase 6 Custom Indicator Engine & Library', () => {
  it('starts with 0 indicators enabled by default', () => {
    assert.equal(useIndicatorStore.getState().activeIndicators.length, 0);
    assert.equal(BUILTIN_INDICATORS.length, 10);
  });

  it('blocks DOM, storage, and network globals in compiler and runtime sandbox', async () => {
    await assert.rejects(
      () =>
        compileIndicatorCode(
          'typescript',
          `function calculate(ctx: IndicatorContext) { fetch('https://evil.test'); return { name: 'X', type: 'line', pane: 'overlay', data: [] }; }`,
        ),
      /blocked/i,
    );

    await assert.rejects(
      () =>
        compileIndicatorCode(
          'javascript',
          `function calculate(ctx) { window.alert(1); return { name: 'X', type: 'line', pane: 'overlay', data: [] }; }`,
        ),
      /blocked/i,
    );

    // Even if user passes indirect global lookup via compiled JS, shadowed globals are undefined
    const compiled = await compileIndicatorCode(
      'typescript',
      `function calculate(ctx: IndicatorContext): IndicatorOutput {
        const gType = typeof globalThis;
        const pType = typeof postMessage;
        if (gType !== 'undefined' || pType !== 'undefined') {
          throw new Error('Sandbox leak');
        }
        return {
          name: 'Safe',
          type: 'line',
          pane: 'overlay',
          data: [{ time: ctx.candles[0].time, value: 1 }],
        };
      }`,
    );

    const out = evaluateCompiledIndicator(compiled, {
      candles: buildTestCandles(5),
      inputs: {},
    });
    assert.equal(out.length, 1);
    assert.equal(out[0].name, 'Safe');
  });

  it('compiles and evaluates all 10 built-in indicators cleanly', async () => {
    const candles = buildTestCandles(60);

    for (const def of BUILTIN_INDICATORS) {
      const compiled = await compileIndicatorCode(def.language, def.code);
      const inputs: Record<string, number> = {};
      for (const s of def.inputSchema) {
        inputs[s.key] = s.defaultValue;
      }

      const outputs = evaluateCompiledIndicator(compiled, { candles, inputs });
      assert.ok(outputs.length >= 1, `${def.id} must emit at least one plot`);
      for (const plot of outputs) {
        assert.ok(plot.data.length > 0, `${def.id} plot ${plot.name} must emit data points`);
        for (let i = 1; i < plot.data.length; i += 1) {
          assert.ok(plot.data[i].time > plot.data[i - 1].time, 'timestamps must be ascending');
        }
      }

      if (def.id === 'builtin:rsi') {
        for (const pt of outputs[0].data) {
          assert.ok(pt.value >= 0 && pt.value <= 100, 'RSI must stay within 0..100');
        }
      }

      if (def.id === 'builtin:macd') {
        assert.equal(outputs.length, 3);
        assert.equal(outputs[2].type, 'histogram');
      }

      if (def.id === 'builtin:bollinger_bands') {
        assert.equal(outputs.length, 3);
        const last = outputs[0].data.length - 1;
        assert.ok(outputs[0].data[last].value >= outputs[1].data[last].value);
        assert.ok(outputs[1].data[last].value >= outputs[2].data[last].value);
      }
    }
  });

  it('supports saving, adding, configuring, toggling, and deleting custom indicators', () => {
    const store = useIndicatorStore.getState();
    const saved = store.saveCustomDefinition({
      name: 'My Test EMA',
      description: 'Custom test script',
      language: 'typescript',
      code: BUILTIN_INDICATORS[1].code,
      inputSchema: [{ key: 'period', label: 'Period', defaultValue: 10 }],
    });

    assert.ok(useIndicatorStore.getState().customDefinitions.some((d) => d.id === saved.id));

    const inst = useIndicatorStore.getState().addIndicatorToChart(saved.id);
    assert.ok(inst);
    assert.equal(useIndicatorStore.getState().activeIndicators.length, 1);

    useIndicatorStore.getState().updateIndicatorInputs(inst.instanceId, { period: 25 });
    useIndicatorStore.getState().updateIndicatorPlotStyle(inst.instanceId, 'EMA', {
      color: '#22c55e',
      lineWidth: 3,
    });
    useIndicatorStore.getState().toggleIndicatorEnabled(inst.instanceId);

    const updated = useIndicatorStore.getState().activeIndicators[0];
    assert.equal(updated.inputs.period, 25);
    assert.equal(updated.plotStyles.EMA.color, '#22c55e');
    assert.equal(updated.plotStyles.EMA.lineWidth, 3);
    assert.equal(updated.enabled, false);

    useIndicatorStore.getState().deleteCustomDefinition(saved.id);
    assert.equal(useIndicatorStore.getState().activeIndicators.length, 0);
  });

  it('evaluates JavaScript multi-plot separate-pane indicators and validates errors cleanly', async () => {
    const compiled = await compileIndicatorCode(
      'javascript',
      `function calculate(context) {
        const { candles, inputs } = context;
        const mult = inputs.mult || 1;
        const spread = [];
        const baseline = [];
        for (const c of candles) {
          spread.push({ time: c.time, value: (c.high - c.low) * mult });
          baseline.push({ time: c.time, value: 0 });
        }
        return [
          { name: 'RangeArea', type: 'area', pane: 'separate', color: '#a855f7', data: spread },
          { name: 'Zero', type: 'line', pane: 'separate', color: '#64748b', data: baseline },
        ];
      }`,
    );

    const outputs = evaluateCompiledIndicator(compiled, {
      candles: buildTestCandles(15),
      inputs: { mult: 2 },
    });
    assert.equal(outputs.length, 2);
    assert.equal(outputs[0].type, 'area');
    assert.equal(outputs[0].pane, 'separate');
    assert.equal(outputs[0].data.length, 15);

    const missingFn = await compileIndicatorCode('javascript', 'const x = 1;');
    assert.throws(
      () => evaluateCompiledIndicator(missingFn, { candles: buildTestCandles(5), inputs: {} }),
      /calculate/i,
    );

    const badOutput = await compileIndicatorCode('javascript', 'function calculate() { return null; }');
    assert.throws(
      () => evaluateCompiledIndicator(badOutput, { candles: buildTestCandles(5), inputs: {} }),
      /IndicatorOutput/i,
    );
  });

  it('supports adding multiple simultaneous indicators and clearing them cleanly', () => {
    const store = useIndicatorStore.getState();
    store.clearAllActiveIndicators();
    const first = store.addIndicatorToChart('builtin:sma');
    const second = store.addIndicatorToChart('builtin:rsi');
    assert.ok(first && second);
    assert.equal(useIndicatorStore.getState().activeIndicators.length, 2);

    useIndicatorStore.getState().removeIndicatorFromChart(first.instanceId);
    assert.equal(useIndicatorStore.getState().activeIndicators.length, 1);
    assert.equal(useIndicatorStore.getState().activeIndicators[0].instanceId, second.instanceId);

    useIndicatorStore.getState().clearAllActiveIndicators();
    assert.equal(useIndicatorStore.getState().activeIndicators.length, 0);
  });
});
