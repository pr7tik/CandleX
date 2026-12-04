import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import type { ISeriesApi, SeriesType, Time } from 'lightweight-charts';
import { DARK_CHART_SETTINGS, type DrawingObject } from '@candlex/shared';
import { hitTestDrawingGeometry } from '../src/chart/primitives/coordinateUtils';
import { useChartStore } from '../src/stores/useChartStore';
import {
  DEFAULT_FAVORITE_TOOLS,
  useDrawingStore,
} from '../src/stores/useDrawingStore';

const DUMMY_SERIES = {
  priceToCoordinate: () => 0,
} as unknown as ISeriesApi<SeriesType, Time>;

function makeDrawing(toolType: DrawingObject['toolType']): DrawingObject {
  return {
    id: `test-${toolType}`,
    instrument: 'EUR_USD',
    timeframe: '1h',
    toolType,
    anchors: [
      { time: 1700000000, price: 1.08 },
      { time: 1700003600, price: 1.09 },
    ],
    style: { color: '#38bdf8', lineWidth: 1, lineStyle: 'solid' },
    visible: true,
    locked: false,
    createdAt: 1,
    updatedAt: 1,
  };
}

describe('Quick Tool Access Bar & New Drawing Tools', () => {
  beforeEach(() => {
    useChartStore.getState().resetSettings();
  });

  it('defaults favoriteTools to Lines, Rectangle, Long position, Short position, and Fib Trace', () => {
    assert.deepEqual(DEFAULT_FAVORITE_TOOLS, [
      'trendline',
      'rectangle',
      'long_position',
      'short_position',
      'fib_retracement',
    ]);
    assert.deepEqual(useDrawingStore.getState().favoriteTools, DEFAULT_FAVORITE_TOOLS);
  });

  it('adds and removes drawing tools including Brush, Path, Circle, Ellipse in favoriteTools', () => {
    const store = useDrawingStore.getState();
    store.toggleFavoriteTool('brush');
    store.toggleFavoriteTool('ellipse');
    assert.equal(useDrawingStore.getState().favoriteTools.includes('brush'), true);
    assert.equal(useDrawingStore.getState().favoriteTools.includes('ellipse'), true);

    store.toggleFavoriteTool('brush');
    store.toggleFavoriteTool('ellipse');
    assert.equal(useDrawingStore.getState().favoriteTools.includes('brush'), false);
    assert.equal(useDrawingStore.getState().favoriteTools.includes('ellipse'), false);
  });

  it('reorders favoriteTools left and right cleanly', () => {
    const store = useDrawingStore.getState();
    const initial = [...useDrawingStore.getState().favoriteTools];
    // Move index 3 ('short_position') left to index 1
    store.reorderFavoriteTool(3, 1);
    const afterLeft = useDrawingStore.getState().favoriteTools;
    assert.equal(afterLeft[1], initial[3]);

    // Move index 1 back right to index 3
    store.reorderFavoriteTool(1, 3);
    assert.deepEqual(useDrawingStore.getState().favoriteTools, initial);
  });

  it('supports toggling and resetting showQuickToolsBar in ChartSettings', () => {
    assert.equal(DARK_CHART_SETTINGS.showQuickToolsBar, true);
    assert.equal(useChartStore.getState().settings.showQuickToolsBar, true);

    useChartStore.getState().updateSettings({ showQuickToolsBar: false });
    assert.equal(useChartStore.getState().settings.showQuickToolsBar, false);

    useChartStore.getState().resetSettings();
    assert.equal(useChartStore.getState().settings.showQuickToolsBar, true);
  });

  it('hit-tests arrow, arrow_marker, brush, highlighter, path, circle, and ellipse accurately', () => {
    // Arrow & Arrow Marker from (100, 100) to (200, 100)
    assert.equal(
      hitTestDrawingGeometry(
        150,
        103,
        makeDrawing('arrow'),
        [{ x: 100, y: 100 }, { x: 200, y: 100 }],
        DUMMY_SERIES,
        800,
      ),
      true,
    );
    assert.equal(
      hitTestDrawingGeometry(
        150,
        108,
        makeDrawing('arrow_marker'),
        [{ x: 100, y: 100 }, { x: 200, y: 100 }],
        DUMMY_SERIES,
        800,
      ),
      true,
    );

    // Multi-segment Brush / Highlighter / Path
    const strokePts = [
      { x: 50, y: 50 },
      { x: 100, y: 80 },
      { x: 150, y: 60 },
    ];
    assert.equal(
      hitTestDrawingGeometry(125, 70, makeDrawing('path'), strokePts, DUMMY_SERIES, 800),
      true,
    );
    assert.equal(
      hitTestDrawingGeometry(125, 75, makeDrawing('highlighter'), strokePts, DUMMY_SERIES, 800),
      true,
    );
    assert.equal(
      hitTestDrawingGeometry(125, 130, makeDrawing('brush'), strokePts, DUMMY_SERIES, 800),
      false,
    );

    // Circle centered at (200, 200) with rim at (250, 200) => r = 50
    const circlePts = [
      { x: 200, y: 200 },
      { x: 250, y: 200 },
    ];
    assert.equal(
      hitTestDrawingGeometry(200, 230, makeDrawing('circle'), circlePts, DUMMY_SERIES, 800),
      true,
    );
    assert.equal(
      hitTestDrawingGeometry(290, 200, makeDrawing('circle'), circlePts, DUMMY_SERIES, 800),
      false,
    );

    // Ellipse bounded by (100, 100) to (220, 160) => center (160, 130), rx = 60, ry = 30
    const ellipsePts = [
      { x: 100, y: 100 },
      { x: 220, y: 160 },
    ];
    assert.equal(
      hitTestDrawingGeometry(160, 130, makeDrawing('ellipse'), ellipsePts, DUMMY_SERIES, 800),
      true,
    );
    assert.equal(
      hitTestDrawingGeometry(100, 100, makeDrawing('ellipse'), ellipsePts, DUMMY_SERIES, 800),
      false,
    );
  });
});
