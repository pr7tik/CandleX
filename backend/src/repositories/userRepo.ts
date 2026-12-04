import type { AuthUser } from '@candlex/shared';
import { query } from '../db/pool.js';

export interface UserRow {
  id: string;
  user_id: string;
  password_hash: string;
  avatar_url: string | null;
  created_at: Date;
}

export function mapUserRow(row: UserRow): AuthUser {
  return {
    id: row.id,
    userId: row.user_id,
    avatarUrl: row.avatar_url ?? null,
    createdAt: row.created_at.toISOString(),
  };
}

export async function findUserByLoginId(userId: string): Promise<UserRow | null> {
  const res = await query<UserRow>(
    'SELECT id, user_id, password_hash, avatar_url, created_at FROM users WHERE LOWER(user_id) = LOWER($1)',
    [userId.trim()],
  );
  return res.rows[0] ?? null;
}

export async function findUserById(id: string): Promise<AuthUser | null> {
  const res = await query<UserRow>(
    'SELECT id, user_id, password_hash, avatar_url, created_at FROM users WHERE id = $1',
    [id],
  );
  return res.rows[0] ? mapUserRow(res.rows[0]) : null;
}

export async function createUser(
  userId: string,
  passwordHash: string,
  avatarUrl: string | null = null,
): Promise<AuthUser> {
  const cleanId = userId.trim();
  const res = await query<UserRow>(
    `INSERT INTO users (user_id, password_hash, avatar_url)
     VALUES ($1, $2, $3)
     RETURNING id, user_id, password_hash, avatar_url, created_at`,
    [cleanId, passwordHash, avatarUrl],
  );
  return mapUserRow(res.rows[0]);
}

export async function updateUserAvatar(
  id: string,
  avatarUrl: string | null,
): Promise<AuthUser | null> {
  const res = await query<UserRow>(
    `UPDATE users
     SET avatar_url = $2, updated_at = NOW()
     WHERE id = $1
     RETURNING id, user_id, password_hash, avatar_url, created_at`,
    [id, avatarUrl],
  );
  return res.rows[0] ? mapUserRow(res.rows[0]) : null;
}
