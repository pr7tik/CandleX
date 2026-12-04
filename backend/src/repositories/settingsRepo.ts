import type { ChartSettings } from '@candlex/shared';
import { query } from '../db/pool.js';

interface ChartSettingsRow {
  settings_json: ChartSettings;
}

export async function getChartSettingsByUser(userId: string): Promise<ChartSettings | null> {
  const res = await query<ChartSettingsRow>(
    'SELECT settings_json FROM chart_settings WHERE user_id = $1',
    [userId],
  );
  return res.rows[0]?.settings_json ?? null;
}

export async function upsertChartSettingsByUser(
  userId: string,
  settings: ChartSettings,
): Promise<ChartSettings> {
  const res = await query<ChartSettingsRow>(
    `INSERT INTO chart_settings (user_id, settings_json, updated_at)
     VALUES ($1, $2::jsonb, NOW())
     ON CONFLICT (user_id)
     DO UPDATE SET settings_json = EXCLUDED.settings_json, updated_at = NOW()
     RETURNING settings_json`,
    [userId, JSON.stringify(settings)],
  );
  return res.rows[0].settings_json;
}
