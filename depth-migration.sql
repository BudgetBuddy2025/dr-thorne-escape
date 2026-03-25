ALTER TABLE scores ADD COLUMN IF NOT EXISTS difficulty_level TEXT DEFAULT 'breach';

-- Allow null daily_key so regular (non-daily) games can be recorded
ALTER TABLE scores ALTER COLUMN daily_key DROP NOT NULL;

-- Track how fast a player earned each badge (game session duration)
ALTER TABLE user_achievements ADD COLUMN IF NOT EXISTS time_seconds INT;
