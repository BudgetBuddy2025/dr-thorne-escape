export const MIGRATION_SQL = `
-- Run this in your Supabase SQL Editor

CREATE TABLE IF NOT EXISTS profiles (
  id UUID REFERENCES auth.users ON DELETE CASCADE PRIMARY KEY,
  username TEXT UNIQUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS scores (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  username TEXT,
  npc_id TEXT NOT NULL,
  moves INTEGER NOT NULL,
  time_seconds INTEGER NOT NULL,
  escaped BOOLEAN NOT NULL,
  daily_key TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS scores_daily_key_idx ON scores(daily_key);
CREATE INDEX IF NOT EXISTS scores_npc_id_idx ON scores(npc_id);
`.trim();
