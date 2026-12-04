-- CandleX V-2 Migration 002: Switch to User ID login and support custom/default avatars

ALTER TABLE users ADD COLUMN IF NOT EXISTS user_id TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_url TEXT;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'users' AND column_name = 'email'
  ) THEN
    ALTER TABLE users ALTER COLUMN email DROP NOT NULL;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'users' AND column_name = 'display_name'
  ) THEN
    ALTER TABLE users ALTER COLUMN display_name DROP NOT NULL;
    UPDATE users SET user_id = COALESCE(user_id, display_name, email) WHERE user_id IS NULL;
  END IF;
END $$;

ALTER TABLE users ALTER COLUMN user_id SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_user_id_lower ON users (LOWER(user_id));
