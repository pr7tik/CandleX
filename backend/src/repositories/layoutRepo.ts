import type {
  ActiveIndicatorInstance,
  ChartLayoutSnapshot,
  ChartLayoutSummary,
  ChartSettings,
  ChartType,
  CreateLayoutPayload,
  DrawableToolType,
  DrawingAnchor,
  DrawingObject,
  DrawingStyle,
  SaveLayoutPayload,
  Timeframe,
  WatchlistsSnapshot,
} from '@candlex/shared';
import type { PoolClient } from 'pg';
import { query, withTransaction } from '../db/pool.js';

interface LayoutRow {
  id: string;
  name: string;
  instrument: string;
  timeframe: Timeframe;
  chart_type: ChartType;
  settings_snapshot: ChartSettings;
  watchlist_snapshot: WatchlistsSnapshot;
  created_at: Date;
  updated_at: Date;
}

interface IndicatorConfigRow {
  instance_id: string;
  definition_id: string;
  name: string;
  enabled: boolean;
  inputs: Record<string, number>;
  plot_styles: ActiveIndicatorInstance['plotStyles'];
}

interface DrawingRow {
  drawing_id: string;
  instrument: string;
  timeframe: Timeframe;
  tool_type: DrawableToolType;
  anchors: DrawingAnchor[];
  style: DrawingStyle;
  text_content: string | null;
  visible: boolean;
  locked: boolean;
  created_at: Date;
  updated_at: Date;
}

function mapLayoutSummary(row: LayoutRow): ChartLayoutSummary {
  return {
    id: row.id,
    name: row.name,
    instrument: row.instrument,
    timeframe: row.timeframe,
    chartType: row.chart_type,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

async function replaceLayoutChildren(
  client: PoolClient,
  userId: string,
  layoutId: string,
  indicators: ActiveIndicatorInstance[],
  drawings: DrawingObject[],
): Promise<void> {
  await client.query('DELETE FROM indicator_configs WHERE layout_id = $1 AND user_id = $2', [
    layoutId,
    userId,
  ]);
  await client.query('DELETE FROM drawings WHERE layout_id = $1 AND user_id = $2', [
    layoutId,
    userId,
  ]);

  for (let i = 0; i < indicators.length; i++) {
    const ind = indicators[i];
    await client.query(
      `INSERT INTO indicator_configs (layout_id, user_id, instance_id, definition_id, name, enabled, inputs, plot_styles, sort_order)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::jsonb, $9)`,
      [
        layoutId,
        userId,
        ind.instanceId,
        ind.definitionId,
        ind.name,
        ind.enabled,
        JSON.stringify(ind.inputs),
        JSON.stringify(ind.plotStyles),
        i,
      ],
    );
  }

  for (const d of drawings) {
    await client.query(
      `INSERT INTO drawings (layout_id, user_id, drawing_id, instrument, timeframe, tool_type, anchors, style, text_content, visible, locked)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::jsonb, $9, $10, $11)`,
      [
        layoutId,
        userId,
        d.id,
        d.instrument,
        d.timeframe,
        d.toolType,
        JSON.stringify(d.anchors),
        JSON.stringify(d.style),
        d.text ?? null,
        d.visible,
        d.locked,
      ],
    );
  }
}

export async function listLayouts(userId: string): Promise<ChartLayoutSummary[]> {
  const res = await query<LayoutRow>(
    `SELECT id, name, instrument, timeframe, chart_type, settings_snapshot, watchlist_snapshot, created_at, updated_at
     FROM chart_layouts
     WHERE user_id = $1
     ORDER BY updated_at DESC`,
    [userId],
  );
  return res.rows.map(mapLayoutSummary);
}

export async function getFullLayout(
  userId: string,
  layoutId: string,
): Promise<ChartLayoutSnapshot | null> {
  const layoutRes = await query<LayoutRow>(
    `SELECT id, name, instrument, timeframe, chart_type, settings_snapshot, watchlist_snapshot, created_at, updated_at
     FROM chart_layouts
     WHERE id = $1 AND user_id = $2`,
    [layoutId, userId],
  );
  const layout = layoutRes.rows[0];
  if (!layout) return null;

  const indRes = await query<IndicatorConfigRow>(
    `SELECT instance_id, definition_id, name, enabled, inputs, plot_styles
     FROM indicator_configs
     WHERE layout_id = $1 AND user_id = $2
     ORDER BY sort_order ASC`,
    [layoutId, userId],
  );

  const drawRes = await query<DrawingRow>(
    `SELECT drawing_id, instrument, timeframe, tool_type, anchors, style, text_content, visible, locked, created_at, updated_at
     FROM drawings
     WHERE layout_id = $1 AND user_id = $2
     ORDER BY created_at ASC`,
    [layoutId, userId],
  );

  return {
    ...mapLayoutSummary(layout),
    settings: layout.settings_snapshot,
    watchlist: layout.watchlist_snapshot,
    indicators: indRes.rows.map((r) => ({
      instanceId: r.instance_id,
      definitionId: r.definition_id,
      name: r.name,
      enabled: r.enabled,
      inputs: r.inputs ?? {},
      plotStyles: r.plot_styles ?? {},
    })),
    drawings: drawRes.rows.map((d) => ({
      id: d.drawing_id,
      instrument: d.instrument,
      timeframe: d.timeframe,
      toolType: d.tool_type,
      anchors: d.anchors,
      style: d.style,
      text: d.text_content ?? undefined,
      visible: d.visible,
      locked: d.locked,
      createdAt: d.created_at.getTime(),
      updatedAt: d.updated_at.getTime(),
    })),
  };
}

export async function createLayout(
  userId: string,
  payload: CreateLayoutPayload,
): Promise<ChartLayoutSnapshot> {
  const layoutId = await withTransaction(async (client) => {
    const res = await client.query<{ id: string }>(
      `INSERT INTO chart_layouts (user_id, name, instrument, timeframe, chart_type, settings_snapshot, watchlist_snapshot)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb)
       RETURNING id`,
      [
        userId,
        payload.name.trim(),
        payload.instrument,
        payload.timeframe,
        payload.chartType,
        JSON.stringify(payload.settings),
        JSON.stringify(payload.watchlist),
      ],
    );
    const id = res.rows[0].id;
    await replaceLayoutChildren(client, userId, id, payload.indicators, payload.drawings);
    return id;
  });

  const full = await getFullLayout(userId, layoutId);
  if (!full) throw new Error('Created layout could not be reloaded');
  return full;
}

export async function renameLayout(
  userId: string,
  layoutId: string,
  name: string,
): Promise<ChartLayoutSummary | null> {
  const res = await query<LayoutRow>(
    `UPDATE chart_layouts
     SET name = $3, updated_at = NOW()
     WHERE id = $1 AND user_id = $2
     RETURNING id, name, instrument, timeframe, chart_type, settings_snapshot, watchlist_snapshot, created_at, updated_at`,
    [layoutId, userId, name.trim()],
  );
  return res.rows[0] ? mapLayoutSummary(res.rows[0]) : null;
}

export async function saveLayoutSnapshot(
  userId: string,
  layoutId: string,
  payload: SaveLayoutPayload,
): Promise<ChartLayoutSnapshot | null> {
  const updated = await withTransaction(async (client) => {
    const res = await client.query<{ id: string }>(
      `UPDATE chart_layouts
       SET name = COALESCE($3, name),
           instrument = $4,
           timeframe = $5,
           chart_type = $6,
           settings_snapshot = $7::jsonb,
           watchlist_snapshot = $8::jsonb,
           updated_at = NOW()
       WHERE id = $1 AND user_id = $2
       RETURNING id`,
      [
        layoutId,
        userId,
        payload.name ? payload.name.trim() : null,
        payload.instrument,
        payload.timeframe,
        payload.chartType,
        JSON.stringify(payload.settings),
        JSON.stringify(payload.watchlist),
      ],
    );
    if (res.rows.length === 0) return false;
    await replaceLayoutChildren(client, userId, layoutId, payload.indicators, payload.drawings);
    return true;
  });

  if (!updated) return null;
  return getFullLayout(userId, layoutId);
}

export async function deleteLayout(userId: string, layoutId: string): Promise<boolean> {
  const res = await query('DELETE FROM chart_layouts WHERE id = $1 AND user_id = $2', [
    layoutId,
    userId,
  ]);
  return (res.rowCount ?? 0) > 0;
}
