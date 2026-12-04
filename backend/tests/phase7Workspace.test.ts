import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { DARK_CHART_SETTINGS } from '@candlex/shared';
import { createApp } from '../src/app.js';

let server: http.Server;
let baseUrl = '';
let tempDataDir = '';
const prevDataDir = process.env.CANDLEX_DEV_DATA_DIR;

describe('Phase 7 Auth, User Settings, Watchlists, Indicators & Saved Layouts API', () => {
  let userAToken = '';
  let userBToken = '';
  let savedIndicatorId = '';
  let layoutId = '';

  before(async () => {
    tempDataDir = await fs.mkdtemp(path.join(os.tmpdir(), 'candlex-phase7-'));
    process.env.CANDLEX_DEV_DATA_DIR = tempDataDir;

    const app = createApp();
    server = http.createServer(app);
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server.address();
    if (!addr || typeof addr === 'string') {
      throw new Error('Failed to bind ephemeral port for Phase 7 tests');
    }
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
    if (prevDataDir === undefined) {
      delete process.env.CANDLEX_DEV_DATA_DIR;
    } else {
      process.env.CANDLEX_DEV_DATA_DIR = prevDataDir;
    }
    if (tempDataDir) {
      await fs.rm(tempDataDir, { recursive: true, force: true });
    }
  });

  it('registers, logs in, rejects duplicates/bad passwords, and updates avatar', async () => {
    const regA = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: 'trader_alpha', password: 'password123' }),
    });
    assert.equal(regA.status, 201);
    const bodyA = (await regA.json()) as { token: string; user: { id: string; userId: string } };
    assert.ok(bodyA.token);
    assert.equal(bodyA.user.userId, 'trader_alpha');
    userAToken = bodyA.token;

    const dup = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: 'Trader_Alpha', password: 'password123' }),
    });
    assert.equal(dup.status, 409);

    const badPass = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: 'trader_alpha', password: 'wrong' }),
    });
    assert.equal(badPass.status, 401);

    const patchAvatar = await fetch(`${baseUrl}/api/auth/avatar`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${userAToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ avatarUrl: 'preset:emerald' }),
    });
    assert.equal(patchAvatar.status, 200);
    const avatarBody = (await patchAvatar.json()) as { user: { avatarUrl: string } };
    assert.equal(avatarBody.user.avatarUrl, 'preset:emerald');

    const regB = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: 'trader_beta', password: 'password456' }),
    });
    assert.equal(regB.status, 201);
    userBToken = ((await regB.json()) as { token: string }).token;
  });

  it('persists ChartSettings and Watchlists per authenticated user', async () => {
    const emptySettings = await fetch(`${baseUrl}/api/settings`, {
      headers: { Authorization: `Bearer ${userAToken}` },
    });
    assert.equal(emptySettings.status, 200);
    assert.equal(((await emptySettings.json()) as { settings: unknown }).settings, null);

    const customSettings = {
      ...DARK_CHART_SETTINGS,
      backgroundColor: '#050814',
      bullishColor: '#22c55e',
      bearishColor: '#f43f5e',
      showGrid: false,
    };

    const putSettings = await fetch(`${baseUrl}/api/settings`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${userAToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(customSettings),
    });
    assert.equal(putSettings.status, 200);

    const getSettings = await fetch(`${baseUrl}/api/settings`, {
      headers: { Authorization: `Bearer ${userAToken}` },
    });
    assert.equal(getSettings.status, 200);
    const fetched = (await getSettings.json()) as { settings: typeof customSettings };
    assert.equal(fetched.settings.backgroundColor, '#050814');
    assert.equal(fetched.settings.showGrid, false);

    const putWatchlist = await fetch(`${baseUrl}/api/watchlists/watchlist`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${userAToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ instruments: ['XAU_USD', 'EUR_USD', 'XAU_USD'] }),
    });
    assert.equal(putWatchlist.status, 200);
    const wlBody = (await putWatchlist.json()) as { instruments: string[] };
    assert.deepEqual(wlBody.instruments, ['XAU_USD', 'EUR_USD']);

    const putRedlist = await fetch(`${baseUrl}/api/watchlists/redlist`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${userAToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ instruments: ['NAS100_USD'] }),
    });
    assert.equal(putRedlist.status, 200);

    const getLists = await fetch(`${baseUrl}/api/watchlists`, {
      headers: { Authorization: `Bearer ${userAToken}` },
    });
    assert.equal(getLists.status, 200);
    assert.deepEqual(await getLists.json(), {
      watchlistIds: ['XAU_USD', 'EUR_USD'],
      redlistIds: ['NAS100_USD'],
    });
  });

  it('supports Saved Indicator and Chart Layout CRUD with strict user isolation', async () => {
    const createInd = await fetch(`${baseUrl}/api/indicators`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${userAToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: 'Gold Bias EMA',
        shortName: 'GEMA',
        description: 'Custom test indicator',
        language: 'typescript',
        code: 'function calculate(ctx) { return { name: "GEMA", type: "line", pane: "overlay", data: [] }; }',
        inputSchema: [{ key: 'period', label: 'Period', defaultValue: 21 }],
        defaultPlotStyles: { GEMA: { color: '#38bdf8', lineWidth: 2 } },
      }),
    });
    assert.equal(createInd.status, 201);
    const createdInd = (await createInd.json()) as { indicator: { id: string; name: string } };
    savedIndicatorId = createdInd.indicator.id;

    const layoutPayload = {
      name: 'Gold 4H Swing',
      instrument: 'XAU_USD',
      timeframe: '4h',
      chartType: 'candlestick',
      settings: { ...DARK_CHART_SETTINGS, backgroundColor: '#020617' },
      watchlist: { watchlistIds: ['XAU_USD', 'EUR_USD'], redlistIds: ['XAG_USD'] },
      indicators: [
        {
          instanceId: 'ind_1',
          definitionId: savedIndicatorId,
          name: 'Gold Bias EMA',
          enabled: true,
          inputs: { period: 21 },
          plotStyles: {},
        },
      ],
      drawings: [
        {
          id: 'draw_1',
          instrument: 'XAU_USD',
          timeframe: '4h',
          toolType: 'trendline',
          anchors: [
            { time: 1700000000, price: 2600 },
            { time: 1700014400, price: 2650 },
          ],
          style: { color: '#38bdf8', lineWidth: 1, lineStyle: 'solid' },
          visible: true,
          locked: false,
          createdAt: 1700000000000,
          updatedAt: 1700000000000,
        },
      ],
    };

    const createLay = await fetch(`${baseUrl}/api/layouts`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${userAToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(layoutPayload),
    });
    assert.equal(createLay.status, 201);
    const createdLay = (await createLay.json()) as {
      layout: { id: string; name: string; drawings: unknown[]; indicators: unknown[] };
    };
    layoutId = createdLay.layout.id;
    assert.equal(createdLay.layout.drawings.length, 1);
    assert.equal(createdLay.layout.indicators.length, 1);

    // User B cannot access or mutate User A's layout or indicator
    const crossRead = await fetch(`${baseUrl}/api/layouts/${layoutId}`, {
      headers: { Authorization: `Bearer ${userBToken}` },
    });
    assert.equal(crossRead.status, 404);

    const crossDeleteInd = await fetch(`${baseUrl}/api/indicators/${savedIndicatorId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${userBToken}` },
    });
    assert.equal(crossDeleteInd.status, 404);

    const renameRes = await fetch(`${baseUrl}/api/layouts/${layoutId}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${userAToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ name: 'Gold 4H Renamed' }),
    });
    assert.equal(renameRes.status, 200);
    assert.equal(((await renameRes.json()) as { layout: { name: string } }).layout.name, 'Gold 4H Renamed');

    const saveRes = await fetch(`${baseUrl}/api/layouts/${layoutId}`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${userAToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        ...layoutPayload,
        instrument: 'EUR_USD',
        timeframe: '1D',
      }),
    });
    assert.equal(saveRes.status, 200);
    assert.equal(((await saveRes.json()) as { layout: { instrument: string } }).layout.instrument, 'EUR_USD');

    const delLay = await fetch(`${baseUrl}/api/layouts/${layoutId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${userAToken}` },
    });
    assert.equal(delLay.status, 204);

    const afterDel = await fetch(`${baseUrl}/api/layouts/${layoutId}`, {
      headers: { Authorization: `Bearer ${userAToken}` },
    });
    assert.equal(afterDel.status, 404);
  });
});
