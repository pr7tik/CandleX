import type { ListType, WatchlistsSnapshot } from '@candlex/shared';
import { query, withTransaction } from '../db/pool.js';

interface WatchlistInstrumentRow {
  list_type: ListType;
  instrument: string;
}

export async function getWatchlistsByUser(userId: string): Promise<WatchlistsSnapshot> {
  const res = await query<WatchlistInstrumentRow>(
    `SELECT w.list_type, wi.instrument
     FROM watchlists w
     JOIN watchlist_instruments wi ON wi.watchlist_id = w.id
     WHERE w.user_id = $1
     ORDER BY wi.sort_order ASC, wi.added_at ASC`,
    [userId],
  );

  const watchlistIds: string[] = [];
  const redlistIds: string[] = [];

  for (const row of res.rows) {
    if (row.list_type === 'watchlist') watchlistIds.push(row.instrument);
    else if (row.list_type === 'redlist') redlistIds.push(row.instrument);
  }

  return { watchlistIds, redlistIds };
}

export async function replaceWatchlistItems(
  userId: string,
  listType: ListType,
  instruments: string[],
): Promise<string[]> {
  const unique = Array.from(new Set(instruments.map((s) => s.trim()).filter(Boolean)));

  await withTransaction(async (client) => {
    const listName = listType === 'watchlist' ? 'Default Watchlist' : 'Default Redlist';
    const upsertRes = await client.query<{ id: string }>(
      `INSERT INTO watchlists (user_id, name, list_type, is_default)
       VALUES ($1, $2, $3, TRUE)
       ON CONFLICT (user_id, list_type)
       DO UPDATE SET name = EXCLUDED.name
       RETURNING id`,
      [userId, listName, listType],
    );
    const watchlistId = upsertRes.rows[0].id;

    await client.query('DELETE FROM watchlist_instruments WHERE watchlist_id = $1', [watchlistId]);

    for (let i = 0; i < unique.length; i++) {
      await client.query(
        `INSERT INTO watchlist_instruments (watchlist_id, instrument, sort_order)
         VALUES ($1, $2, $3)`,
        [watchlistId, unique[i], i],
      );
    }
  });

  return unique;
}
