ALTER TABLE profiles ADD COLUMN IF NOT EXISTS is_admin BOOLEAN DEFAULT false;

UPDATE profiles SET is_admin = true WHERE id IN (SELECT id FROM auth.users WHERE email IN ('alexander.pri1984@gmail.com', 'iamannlach@gmail.com'));
