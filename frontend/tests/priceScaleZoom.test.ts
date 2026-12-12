import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DARK_CHART_SETTINGS, LIGHT_CHART_SETTINGS } from '@candlex/shared';
import { loadStoredSettings, persistSettings } from '../src/stores/useChartStore';
import {
  MOBILE_ZOOM_SENSITIVITY_MULTIPLIER,
  computeZoomedLogicalRange,
  computeZoomedPriceRange,
  resolveEffectiveZoomSensitivity,
} from '../src/chart/priceScaleZoom';

describe('Price & Time Scale Mouse-Wheel Zoom', () => {
  it('zooms in vertically (narrows price span) when scrolling up on the price scale', () => {
    const initial = { from: 3500, to: 3800 };
    const zoomedIn = computeZoomedPriceRange(initial, -100, 0);
    assert.ok(zoomedIn !== null);
    assert.ok(zoomedIn.to - zoomedIn.from < initial.to - initial.from);
    assert.equal(Number(((zoomedIn.from + zoomedIn.to) / 2).toFixed(6)), 3650);
  });

  it('zooms out vertically (widens price span) when scrolling down on the price scale', () => {
    const initial = { from: 3500, to: 3800 };
    const zoomedOut = computeZoomedPriceRange(initial, 100, 0);
    assert.ok(zoomedOut !== null);
    assert.ok(zoomedOut.to - zoomedOut.from > initial.to - initial.from);
    assert.equal(Number(((zoomedOut.from + zoomedOut.to) / 2).toFixed(6)), 3650);
  });

  it('scales geometrically in logarithmic mode while preserving positive bounds', () => {
    const initial = { from: 100, to: 400 };
    const zoomedIn = computeZoomedPriceRange(initial, -120, 0, true);
    assert.ok(zoomedIn !== null);
    assert.ok(zoomedIn.from > 0);
    assert.ok(zoomedIn.to - zoomedIn.from < initial.to - initial.from);
    // Geometric midpoint sqrt(100 * 400) = 200 stays preserved
    assert.ok(Math.abs(Math.sqrt(zoomedIn.from * zoomedIn.to) - 200) < 1e-6);
  });

  it('zooms horizontally at 50% intensity anchored under cursor', () => {
    const initial = { from: 0, to: 100 };
    const zoomedIn = computeZoomedLogicalRange(initial, 400, 800, -100, 0);
    assert.ok(zoomedIn !== null);
    // +5% barSpacing => nextSpan = 100 / 1.05 ≈ 95.238
    assert.ok(Math.abs((zoomedIn.to - zoomedIn.from) - 100 / 1.05) < 1e-6);
    // Cursor at center (t = 0.5) keeps midpoint at 50
    assert.ok(Math.abs(((zoomedIn.from + zoomedIn.to) / 2) - 50) < 1e-6);

    const zoomedOut = computeZoomedLogicalRange(initial, 400, 800, 100, 0);
    assert.ok(zoomedOut !== null);
    // -5% barSpacing => nextSpan = 100 / 0.95 ≈ 105.263
    assert.ok(Math.abs((zoomedOut.to - zoomedOut.from) - 100 / 0.95) < 1e-6);
  });

  it('returns null for zero delta or degenerate ranges', () => {
    assert.equal(computeZoomedPriceRange({ from: 100, to: 200 }, 0, 0), null);
    assert.equal(computeZoomedPriceRange({ from: 200, to: 200 }, 100, 0), null);
    assert.equal(computeZoomedPriceRange({ from: Number.NaN, to: 200 }, 100, 0), null);
    assert.equal(computeZoomedLogicalRange({ from: 0, to: 100 }, 400, 0, -100, 0), null);
  });

  it('boosts default 1.00x zoom sensitivity on mobile viewports while leaving desktop unchanged', () => {
    assert.equal(resolveEffectiveZoomSensitivity(1, false), 1);
    assert.equal(resolveEffectiveZoomSensitivity(1, true), MOBILE_ZOOM_SENSITIVITY_MULTIPLIER);

    const initial = { from: 0, to: 100 };
    const desktopZoom = computeZoomedLogicalRange(
      initial,
      180,
      360,
      -100,
      0,
      resolveEffectiveZoomSensitivity(1, false),
    );
    const mobileZoom = computeZoomedLogicalRange(
      initial,
      180,
      360,
      -100,
      0,
      resolveEffectiveZoomSensitivity(1, true),
    );
    assert.ok(desktopZoom !== null && mobileZoom !== null);
    const desktopSpanReduction = 100 - (desktopZoom.to - desktopZoom.from);
    const mobileSpanReduction = 100 - (mobileZoom.to - mobileZoom.from);
    assert.ok(mobileSpanReduction > desktopSpanReduction * 2.3);
  });

  it('defaults autoScale to true on page load/refresh even if stored settings had autoScale false', () => {
    assert.equal(DARK_CHART_SETTINGS.autoScale, true);
    assert.equal(LIGHT_CHART_SETTINGS.autoScale, true);

    const memory = new Map<string, string>();
    const prevStorage = globalThis.localStorage;
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (key: string) => memory.get(key) ?? null,
        setItem: (key: string, val: string) => {
          memory.set(key, String(val));
        },
        removeItem: (key: string) => {
          memory.delete(key);
        },
      },
    });
    try {
      persistSettings({ ...DARK_CHART_SETTINGS, autoScale: false });
      const loaded = loadStoredSettings();
      assert.equal(loaded.autoScale, true);
    } finally {
      Object.defineProperty(globalThis, 'localStorage', {
        configurable: true,
        value: prevStorage,
      });
    }
  });
});
