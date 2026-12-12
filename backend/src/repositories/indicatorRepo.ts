import type {
  IndicatorInputSchema,
  IndicatorLanguage,
  IndicatorPlotStyleOverride,
  SavedIndicatorRecord,
} from '@candlex/shared';
import { query } from '../db/pool.js';

interface SavedIndicatorRow {
  id: string;
  name: string;
  short_name: string;
  description: string;
  language: IndicatorLanguage;
  code: string;
  input_schema: IndicatorInputSchema[];
  default_plot_styles: Record<string, IndicatorPlotStyleOverride>;
  created_at: Date;
  updated_at: Date;
}

function mapIndicatorRow(row: SavedIndicatorRow): SavedIndicatorRecord {
  return {
    id: row.id,
    name: row.name,
    shortName: row.short_name,
    description: row.description,
    language: row.language,
    code: row.code,
    inputSchema: row.input_schema ?? [],
    defaultPlotStyles: row.default_plot_styles ?? {},
    createdAt: row.created_at.getTime(),
    updatedAt: row.updated_at.getTime(),
  };
}

export interface UpsertSavedIndicatorInput {
  name: string;
  shortName: string;
  description: string;
  language: IndicatorLanguage;
  code: string;
  inputSchema: IndicatorInputSchema[];
  defaultPlotStyles: Record<string, IndicatorPlotStyleOverride>;
}

export async function listSavedIndicators(userId: string): Promise<SavedIndicatorRecord[]> {
  const res = await query<SavedIndicatorRow>(
    `SELECT id, name, short_name, description, language, code, input_schema, default_plot_styles, created_at, updated_at
     FROM saved_indicators
     WHERE user_id = $1
     ORDER BY updated_at DESC`,
    [userId],
  );
  return res.rows.map(mapIndicatorRow);
}

export async function createSavedIndicator(
  userId: string,
  input: UpsertSavedIndicatorInput,
): Promise<SavedIndicatorRecord> {
  const res = await query<SavedIndicatorRow>(
    `INSERT INTO saved_indicators (user_id, name, short_name, description, language, code, input_schema, default_plot_styles)
     VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::jsonb)
     RETURNING id, name, short_name, description, language, code, input_schema, default_plot_styles, created_at, updated_at`,
    [
      userId,
      input.name,
      input.shortName,
      input.description,
      input.language,
      input.code,
      JSON.stringify(input.inputSchema),
      JSON.stringify(input.defaultPlotStyles),
    ],
  );
  return mapIndicatorRow(res.rows[0]);
}

export async function updateSavedIndicator(
  userId: string,
  indicatorId: string,
  input: UpsertSavedIndicatorInput,
): Promise<SavedIndicatorRecord | null> {
  const res = await query<SavedIndicatorRow>(
    `UPDATE saved_indicators
     SET name = $3,
         short_name = $4,
         description = $5,
         language = $6,
         code = $7,
         input_schema = $8::jsonb,
         default_plot_styles = $9::jsonb,
         updated_at = NOW()
     WHERE id = $1 AND user_id = $2
     RETURNING id, name, short_name, description, language, code, input_schema, default_plot_styles, created_at, updated_at`,
    [
      indicatorId,
      userId,
      input.name,
      input.shortName,
      input.description,
      input.language,
      input.code,
      JSON.stringify(input.inputSchema),
      JSON.stringify(input.defaultPlotStyles),
    ],
  );
  return res.rows[0] ? mapIndicatorRow(res.rows[0]) : null;
}

export async function deleteSavedIndicator(userId: string, indicatorId: string): Promise<boolean> {
  const res = await query('DELETE FROM saved_indicators WHERE id = $1 AND user_id = $2', [
    indicatorId,
    userId,
  ]);
  return (res.rowCount ?? 0) > 0;
}
