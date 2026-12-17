-- 010_fixes_and_integrity.sql
-- Fix missing RLS policies, foreign key cascades, and data integrity constraints

-- 1. Allow authenticated users to insert their own profile row (needed for upsert fallback)
DROP POLICY IF EXISTS "Users can insert their own profile" ON profiles;
CREATE POLICY "Users can insert their own profile"
  ON profiles FOR INSERT
  WITH CHECK (auth.uid() = id);

-- 2. Ensure tax_percent, service_charge, and discount are non-negative
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_sessions_tax_percent_valid') THEN
    ALTER TABLE sessions ADD CONSTRAINT chk_sessions_tax_percent_valid CHECK (tax_percent >= 0 AND tax_percent <= 100);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_sessions_service_charge_nonneg') THEN
    ALTER TABLE sessions ADD CONSTRAINT chk_sessions_service_charge_nonneg CHECK (service_charge >= 0);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_sessions_discount_nonneg') THEN
    ALTER TABLE sessions ADD CONSTRAINT chk_sessions_discount_nonneg CHECK (discount >= 0);
  END IF;
END $$;

-- 3. Ensure invite_tokens and payments clean up properly if a participant is removed
ALTER TABLE invite_tokens
  DROP CONSTRAINT IF EXISTS invite_tokens_participant_id_fkey,
  ADD CONSTRAINT invite_tokens_participant_id_fkey
    FOREIGN KEY (participant_id) REFERENCES session_participants(id) ON DELETE CASCADE;

ALTER TABLE payments
  DROP CONSTRAINT IF EXISTS payments_participant_id_fkey,
  ADD CONSTRAINT payments_participant_id_fkey
    FOREIGN KEY (participant_id) REFERENCES session_participants(id) ON DELETE CASCADE;

-- 4. Support Google OAuth metadata (full_name, avatar_url, picture) in auto-profile trigger
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, name, email, avatar_url)
  VALUES (
    NEW.id,
    COALESCE(
      NEW.raw_user_meta_data->>'full_name',
      NEW.raw_user_meta_data->>'name',
      split_part(NEW.email, '@', 1),
      'User'
    ),
    NEW.email,
    COALESCE(
      NEW.raw_user_meta_data->>'avatar_url',
      NEW.raw_user_meta_data->>'picture'
    )
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
