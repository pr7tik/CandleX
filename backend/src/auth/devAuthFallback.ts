import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { AuthUser } from '@candlex/shared';

interface DevUserRecord {
  id: string;
  userId: string;
  passwordHash: string;
  avatarUrl: string | null;
  createdAt: string;
}

function getDevUsersFile(): string {
  const dir = process.env.CANDLEX_DEV_DATA_DIR?.trim() || process.cwd();
  return path.resolve(dir, '.candlex-dev-users.json');
}

let writeQueue: Promise<void> = Promise.resolve();

function enqueueWrite<T>(task: () => Promise<T>): Promise<T> {
  const run = writeQueue.then(task, task);
  writeQueue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

async function readDevUsers(): Promise<DevUserRecord[]> {
  try {
    const raw = await fs.readFile(getDevUsersFile(), 'utf8');
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as DevUserRecord[]) : [];
  } catch {
    return [];
  }
}

async function writeDevUsers(users: DevUserRecord[]): Promise<void> {
  const file = getDevUsersFile();
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, JSON.stringify(users, null, 2), 'utf8');
}

function toAuthUser(rec: DevUserRecord): AuthUser {
  return {
    id: rec.id,
    userId: rec.userId,
    avatarUrl: rec.avatarUrl,
    createdAt: rec.createdAt,
  };
}

export async function devFindUserByLoginId(userId: string): Promise<DevUserRecord | null> {
  const users = await readDevUsers();
  const target = userId.trim().toLowerCase();
  return users.find((u) => u.userId.toLowerCase() === target) ?? null;
}

export async function devFindUserById(id: string): Promise<AuthUser | null> {
  const users = await readDevUsers();
  const found = users.find((u) => u.id === id);
  return found ? toAuthUser(found) : null;
}

export async function devCreateUser(
  userId: string,
  passwordHash: string,
  avatarUrl: string | null = 'preset:aurora',
): Promise<AuthUser> {
  return enqueueWrite(async () => {
    const users = await readDevUsers();
    const rec: DevUserRecord = {
      id: crypto.randomUUID(),
      userId: userId.trim(),
      passwordHash,
      avatarUrl,
      createdAt: new Date().toISOString(),
    };
    users.push(rec);
    await writeDevUsers(users);
    return toAuthUser(rec);
  });
}

export async function devUpdateUserAvatar(
  id: string,
  avatarUrl: string | null,
): Promise<AuthUser | null> {
  return enqueueWrite(async () => {
    const users = await readDevUsers();
    const idx = users.findIndex((u) => u.id === id);
    if (idx < 0) return null;
    users[idx] = { ...users[idx], avatarUrl };
    await writeDevUsers(users);
    return toAuthUser(users[idx]);
  });
}
