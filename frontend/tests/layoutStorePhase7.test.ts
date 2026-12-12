import assert from 'node:assert/strict';
import { after, beforeEach, describe, it } from 'node:test';
import { DARK_CHART_SETTINGS, type ChartLayoutSnapshot } from '@candlex/shared';
import { setStoredAuthToken } from '../src/services/apiClient';
import { useChartStore } from '../src/stores/useChartStore';
import { getDrawingChartKey, useDrawingStore } from '../src/stores/useDrawingStore';
import { useIndicatorStore } from '../src/stores/useIndicatorStore';
import { useLayoutStore } from '../src/stores/useLayoutStore';
import { useWatchlistStore } from '../src/stores/useWatchlistStore';

const memoryStorage = new Map<string, string>();
const originalLocalStorage = globalThis.localStorage;
const originalFetch = globalThis.fetch;

Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (key: string) => memoryStorage.get(key) ?? null,
    setItem: (key: string, value: string) => {
      memoryStorage.set(key, String(value));
    },
    removeItem: (key: string) => {
      memoryStorage.delete(key);
    },
    clear: () => {
      memoryStorage.clear();
    },
  },
});

describe('Phase 7 Layout Store Snapshot & Restoration', () => {
  beforeEach(() => {
    memoryStorage.clear();
    setStoredAuthToken('test-jwt-token');
    useChartStore.setState({
      instrumentId: 'XAU_USD',
      timeframe: '1D',
      chartType: 'candlestick',
      settings: { ...DARK_CHART_SETTINGS },
    });
    useWatchlistStore.setState({
      watchlistIds: ['EUR_USD', 'XAU_USD'],
      redlistIds: ['XAG_USD'],
    });
    useIndicatorStore.getState().clearAllActiveIndicators();
    useDrawingStore.getState().replaceAllDrawings({});
    useLayoutStore.setState({
      user: {
        id: 'user-uuid-1',
        userId: 'trader_one',
        avatarUrl: 'preset:aurora',
        createdAt: new Date().toISOString(),
      },
      layouts: [],
      activeLayoutId: null,
      layoutError: null,
    });
  });

  after(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: originalLocalStorage,
    });
    globalThis.fetch = originalFetch;
  });

  it('captures and restores full layout snapshots with matching instrument:timeframe drawing keys', async () => {
    useChartStore.getState().setInstrument('EUR_USD');
    useChartStore.getState().setTimeframe('4h');
    useChartStore.getState().updateSettings({ backgroundColor: '#09111e' });
    const ind = useIndicatorStore.getState().addIndicatorToChart('builtin:sma');
    assert.ok(ind);

    const drawing = useDrawingStore.getState().createDrawing({
      instrument: 'EUR_USD',
      timeframe: '4h',
      toolType: 'trendline',
      anchors: [
        { time: 1700000000, price: 1.08 },
        { time: 1700014400, price: 1.09 },
      ],
    });

    let storedRemoteLayout: ChartLayoutSnapshot | null = null;

    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';

      if (url.endsWith('/api/layouts') && method === 'POST') {
        const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
        storedRemoteLayout = {
          id: 'layout-uuid-1',
          name: String(body.name),
          instrument: body.instrument as string,
          timeframe: body.timeframe as ChartLayoutSnapshot['timeframe'],
          chartType: body.chartType as ChartLayoutSnapshot['chartType'],
          settings: body.settings as ChartLayoutSnapshot['settings'],
          watchlist: body.watchlist as ChartLayoutSnapshot['watchlist'],
          indicators: body.indicators as ChartLayoutSnapshot['indicators'],
          drawings: body.drawings as ChartLayoutSnapshot['drawings'],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        return new Response(JSON.stringify({ layout: storedRemoteLayout }), {
          status: 201,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      if (url.endsWith('/api/layouts/layout-uuid-1') && method === 'GET') {
        return new Response(JSON.stringify({ layout: storedRemoteLayout }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }

      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }) as typeof fetch;

    const created = await useLayoutStore.getState().createLayout('EUR 4H Plan');
    assert.ok(created);
    assert.equal(created.drawings.length, 1);
    assert.equal(useLayoutStore.getState().activeLayoutId, 'layout-uuid-1');

    // Mutate local state away from the saved layout
    useChartStore.getState().setInstrument('USD_JPY');
    useChartStore.getState().setTimeframe('1m');
    useChartStore.getState().updateSettings({ backgroundColor: '#000000' });
    useIndicatorStore.getState().clearAllActiveIndicators();
    useDrawingStore.getState().replaceAllDrawings({});

    const loaded = await useLayoutStore.getState().loadLayout('layout-uuid-1');
    assert.equal(loaded, true);

    assert.equal(useChartStore.getState().instrumentId, 'EUR_USD');
    assert.equal(useChartStore.getState().timeframe, '4h');
    assert.equal(useChartStore.getState().settings.backgroundColor, '#09111e');
    assert.equal(useIndicatorStore.getState().activeIndicators.length, 1);

    const restoredKey4h = getDrawingChartKey('EUR_USD', '4h');
    const restoredKey1D = getDrawingChartKey('EUR_USD', '1D');
    const restoredDrawings = useDrawingStore.getState().drawingsByChartKey[restoredKey1D] ?? [];
    assert.equal(restoredKey4h, restoredKey1D);
    assert.equal(restoredDrawings.length, 1);
    assert.equal(restoredDrawings[0].id, drawing.id);
  });

  it('keeps cached session on transient 503 cold-start errors and clears only on 401/403', async () => {
    localStorage.setItem(
      'candlex.authUser.v1',
      JSON.stringify({
        id: 'user-uuid-1',
        userId: 'trader_one',
        avatarUrl: 'preset:aurora',
        createdAt: new Date().toISOString(),
      }),
    );

    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ error: 'Service waking up' }), {
        status: 503,
        headers: { 'Content-Type': 'application/json' },
      })) as typeof fetch;

    await useLayoutStore.getState().hydrateSession();
    assert.equal(useLayoutStore.getState().sessionChecked, true);
    assert.equal(useLayoutStore.getState().user?.userId, 'trader_one');
    assert.equal(localStorage.getItem('candlex.authToken.v1'), 'test-jwt-token');

    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json' },
      })) as typeof fetch;

    await useLayoutStore.getState().hydrateSession();
    assert.equal(useLayoutStore.getState().sessionChecked, true);
    assert.equal(useLayoutStore.getState().user, null);
    assert.equal(localStorage.getItem('candlex.authToken.v1'), null);
  });
});
