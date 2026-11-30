// api/_lib/db.ts
import { neon, neonConfig } from '@neondatabase/serverless';

// Ensure fetch is used properly in serverless environments
neonConfig.fetchConnectionCache = true;

export function getDb() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error('DATABASE_URL environment variable is not defined.');
  }
  return neon(url);
}

export async function ensureSchema(sql: ReturnType<typeof neon>) {
  // Safe idempotent bootstrap
  await sql`
    CREATE TABLE IF NOT EXISTS profiles (
      id TEXT PRIMARY KEY,
      callsign TEXT UNIQUE NOT NULL,
      passcode_hash TEXT NOT NULL,
      passcode_salt TEXT NOT NULL,
      role TEXT DEFAULT 'specialist',
      created_at TIMESTAMPTZ DEFAULT NOW(),
      last_login_at TIMESTAMPTZ DEFAULT NOW()
    );
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TIMESTAMPTZ NOT NULL,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS operator_state (
      profile_id TEXT PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
      progress_json JSONB DEFAULT '{}'::jsonb,
      stats_json JSONB DEFAULT '{}'::jsonb,
      rig_json JSONB DEFAULT '{}'::jsonb,
      skill_tree_json JSONB DEFAULT '{}'::jsonb,
      campaign_json JSONB DEFAULT '{}'::jsonb,
      it_admin_json JSONB DEFAULT '{}'::jsonb,
      dojo_json JSONB DEFAULT '{}'::jsonb,
      notes_text TEXT DEFAULT '',
      ui_layout_json JSONB DEFAULT '{}'::jsonb,
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS active_run_state (
      profile_id TEXT PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
      operation_id TEXT NOT NULL,
      seed TEXT NOT NULL,
      state_json JSONB NOT NULL,
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS reports (
      id TEXT PRIMARY KEY,
      profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      operation_id TEXT NOT NULL,
      payload_json JSONB NOT NULL,
      resilience_json JSONB,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS defense_logs (
      id TEXT PRIMARY KEY,
      profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      scenario_id TEXT NOT NULL,
      payload_json JSONB NOT NULL,
      resilience_json JSONB,
      created_at TIMESTAMPTZ DEFAULT NOW()
    );
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS achievements (
      id TEXT PRIMARY KEY,
      profile_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      achievement_key TEXT NOT NULL,
      unlocked_at TIMESTAMPTZ DEFAULT NOW(),
      CONSTRAINT uq_profile_achievement UNIQUE(profile_id, achievement_key)
    );
  `;
}
