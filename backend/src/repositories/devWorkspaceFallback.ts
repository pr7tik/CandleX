import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type {
  ChartLayoutSnapshot,
  ChartLayoutSummary,
  ChartSettings,
  CreateLayoutPayload,
  ListType,
  SaveLayoutPayload,
  SavedIndicatorRecord,
  WatchlistsSnapshot,
} from '@candlex/shared';
import type { UpsertSavedIndicatorInput } from './indicatorRepo.js';

interface UserWorkspaceData {
  settings: ChartSettings | null;
  watchlists: WatchlistsSnapshot;
  indicators: SavedIndicatorRecord[];
  layouts: ChartLayoutSnapshot[];
}

type DevWorkspaceStore = Record<string, UserWorkspaceData>;

function getDevWorkspaceFile(): string {
  const dir = process.env.CANDLEX_DEV_DATA_DIR?.trim() || process.cwd();
  return path.resolve(dir, '.candlex-dev-workspace.json');
}

let writeQueue: Promise<void> = Promise.resolve();

function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const run = writeQueue.then(task, task);
  writeQueue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

function emptyWorkspace(): UserWorkspaceData {
  return {
    settings: null,
    watchlists: { watchlistIds: [], redlistIds: [] },
    indicators: [],
    layouts: [],
  };
}

async function readStore(): Promise<DevWorkspaceStore> {
  try {
    const raw = await fs.readFile(getDevWorkspaceFile(), 'utf8');
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as DevWorkspaceStore) : {};
  } catch {
    return {};
  }
}

async function writeStore(store: DevWorkspaceStore): Promise<void> {
  const file = getDevWorkspaceFile();
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, JSON.stringify(store, null, 2), 'utf8');
}

function ensureUserBucket(store: DevWorkspaceStore, userId: string): UserWorkspaceData {
  if (!store[userId]) {
    store[userId] = emptyWorkspace();
  }
  const bucket = store[userId];
  bucket.watchlists ??= { watchlistIds: [], redlistIds: [] };
  bucket.indicators ??= [];
  bucket.layouts ??= [];
  return bucket;
}

function toSummary(layout: ChartLayoutSnapshot): ChartLayoutSummary {
  return {
    id: layout.id,
    name: layout.name,
    instrument: layout.instrument,
    timeframe: layout.timeframe,
    chartType: layout.chartType,
    createdAt: layout.createdAt,
    updatedAt: layout.updatedAt,
  };
}

// ---------------- Chart Settings ----------------

export async function devGetChartSettingsByUser(userId: string): Promise<ChartSettings | null> {
  const store = await readStore();
  return store[userId]?.settings ?? null;
}

export async function devUpsertChartSettingsByUser(
  userId: string,
  settings: ChartSettings,
): Promise<ChartSettings> {
  return enqueue(async () => {
    const store = await readStore();
    const bucket = ensureUserBucket(store, userId);
    bucket.settings = { ...settings };
    await writeStore(store);
    return bucket.settings;
  });
}

// ---------------- Watchlists & Redlist ----------------

export async function devGetWatchlistsByUser(userId: string): Promise<WatchlistsSnapshot> {
  const store = await readStore();
  const wl = store[userId]?.watchlists;
  return {
    watchlistIds: wl?.watchlistIds ? [...wl.watchlistIds] : [],
    redlistIds: wl?.redlistIds ? [...wl.redlistIds] : [],
  };
}

export async function devReplaceWatchlistItems(
  userId: string,
  listType: ListType,
  instruments: string[],
): Promise<string[]> {
  const unique = Array.from(new Set(instruments.map((s) => s.trim()).filter(Boolean)));
  return enqueue(async () => {
    const store = await readStore();
    const bucket = ensureUserBucket(store, userId);
    if (listType === 'watchlist') {
      bucket.watchlists.watchlistIds = unique;
    } else {
      bucket.watchlists.redlistIds = unique;
    }
    await writeStore(store);
    return unique;
  });
}

// ---------------- Saved Indicators ----------------

export async function devListSavedIndicators(userId: string): Promise<SavedIndicatorRecord[]> {
  const store = await readStore();
  const list = store[userId]?.indicators ?? [];
  return [...list].sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function devCreateSavedIndicator(
  userId: string,
  input: UpsertSavedIndicatorInput,
): Promise<SavedIndicatorRecord> {
  return enqueue(async () => {
    const store = await readStore();
    const bucket = ensureUserBucket(store, userId);
    const now = Date.now();
    const record: SavedIndicatorRecord = {
      id: crypto.randomUUID(),
      name: input.name,
      shortName: input.shortName,
      description: input.description,
      language: input.language,
      code: input.code,
      inputSchema: input.inputSchema,
      defaultPlotStyles: input.defaultPlotStyles,
      createdAt: now,
      updatedAt: now,
    };
    bucket.indicators.unshift(record);
    await writeStore(store);
    return record;
  });
}

export async function devUpdateSavedIndicator(
  userId: string,
  indicatorId: string,
  input: UpsertSavedIndicatorInput,
): Promise<SavedIndicatorRecord | null> {
  return enqueue(async () => {
    const store = await readStore();
    const bucket = ensureUserBucket(store, userId);
    const idx = bucket.indicators.findIndex((ind) => ind.id === indicatorId);
    if (idx < 0) return null;
    const updated: SavedIndicatorRecord = {
      ...bucket.indicators[idx],
      name: input.name,
      shortName: input.shortName,
      description: input.description,
      language: input.language,
      code: input.code,
      inputSchema: input.inputSchema,
      defaultPlotStyles: input.defaultPlotStyles,
      updatedAt: Date.now(),
    };
    bucket.indicators[idx] = updated;
    await writeStore(store);
    return updated;
  });
}

export async function devDeleteSavedIndicator(
  userId: string,
  indicatorId: string,
): Promise<boolean> {
  return enqueue(async () => {
    const store = await readStore();
    const bucket = ensureUserBucket(store, userId);
    const prevLen = bucket.indicators.length;
    bucket.indicators = bucket.indicators.filter((ind) => ind.id !== indicatorId);
    if (bucket.indicators.length === prevLen) return false;
    await writeStore(store);
    return true;
  });
}

// ---------------- Chart Layouts ----------------

export async function devListLayouts(userId: string): Promise<ChartLayoutSummary[]> {
  const store = await readStore();
  const list = store[userId]?.layouts ?? [];
  return [...list]
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
    .map(toSummary);
}

export async function devGetFullLayout(
  userId: string,
  layoutId: string,
): Promise<ChartLayoutSnapshot | null> {
  const store = await readStore();
  return store[userId]?.layouts.find((l) => l.id === layoutId) ?? null;
}

export async function devCreateLayout(
  userId: string,
  payload: CreateLayoutPayload,
): Promise<ChartLayoutSnapshot> {
  return enqueue(async () => {
    const store = await readStore();
    const bucket = ensureUserBucket(store, userId);
    const nowIso = new Date().toISOString();
    const layout: ChartLayoutSnapshot = {
      id: crypto.randomUUID(),
      name: payload.name.trim(),
      instrument: payload.instrument,
      timeframe: payload.timeframe,
      chartType: payload.chartType,
      settings: payload.settings,
      watchlist: {
        watchlistIds: [...payload.watchlist.watchlistIds],
        redlistIds: [...payload.watchlist.redlistIds],
      },
      indicators: payload.indicators ?? [],
      drawings: payload.drawings ?? [],
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    bucket.layouts.unshift(layout);
    await writeStore(store);
    return layout;
  });
}

export async function devRenameLayout(
  userId: string,
  layoutId: string,
  name: string,
): Promise<ChartLayoutSummary | null> {
  return enqueue(async () => {
    const store = await readStore();
    const bucket = ensureUserBucket(store, userId);
    const idx = bucket.layouts.findIndex((l) => l.id === layoutId);
    if (idx < 0) return null;
    bucket.layouts[idx] = {
      ...bucket.layouts[idx],
      name: name.trim(),
      updatedAt: new Date().toISOString(),
    };
    await writeStore(store);
    return toSummary(bucket.layouts[idx]);
  });
}

export async function devSaveLayoutSnapshot(
  userId: string,
  layoutId: string,
  payload: SaveLayoutPayload,
): Promise<ChartLayoutSnapshot | null> {
  return enqueue(async () => {
    const store = await readStore();
    const bucket = ensureUserBucket(store, userId);
    const idx = bucket.layouts.findIndex((l) => l.id === layoutId);
    if (idx < 0) return null;
    const prev = bucket.layouts[idx];
    const updated: ChartLayoutSnapshot = {
      ...prev,
      name: payload.name ? payload.name.trim() : prev.name,
      instrument: payload.instrument,
      timeframe: payload.timeframe,
      chartType: payload.chartType,
      settings: payload.settings,
      watchlist: {
        watchlistIds: [...payload.watchlist.watchlistIds],
        redlistIds: [...payload.watchlist.redlistIds],
      },
      indicators: payload.indicators ?? [],
      drawings: payload.drawings ?? [],
      updatedAt: new Date().toISOString(),
    };
    bucket.layouts[idx] = updated;
    await writeStore(store);
    return updated;
  });
}

export async function devDeleteLayout(userId: string, layoutId: string): Promise<boolean> {
  return enqueue(async () => {
    const store = await readStore();
    const bucket = ensureUserBucket(store, userId);
    const prevLen = bucket.layouts.length;
    bucket.layouts = bucket.layouts.filter((l) => l.id !== layoutId);
    if (bucket.layouts.length === prevLen) return false;
    await writeStore(store);
    return true;
  });
}
