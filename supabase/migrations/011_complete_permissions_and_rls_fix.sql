-- 011_complete_permissions_and_rls_fix.sql
-- Comprehensive, idempotent database repair script:
-- Fixes "permission denied for table groups" (and all other tables),
-- ensures all columns/constraints exist, backfills profiles, and repairs RLS policies.

-- ============================================================================
-- 1. SCHEMA & ROLE GRANTS (Fixes "permission denied for table groups" / 42501)
-- ============================================================================
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated, service_role;
GRANT ALL PRIVILEGES ON ALL ROUTINES IN SCHEMA public TO anon, authenticated, service_role;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT ALL PRIVILEGES ON TABLES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT ALL PRIVILEGES ON SEQUENCES TO anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT ALL PRIVILEGES ON ROUTINES TO anon, authenticated, service_role;

-- ============================================================================
-- 2. ENSURE ALL REQUIRED COLUMNS & CONSTRAINTS EXIST (Idempotent from 009/010)
-- ============================================================================
ALTER TABLE sessions
  ADD COLUMN IF NOT EXISTS host_upi_id TEXT DEFAULT 'host@upi',
  ADD COLUMN IF NOT EXISTS tax_percent NUMERIC(5,2) DEFAULT 5.0,
  ADD COLUMN IF NOT EXISTS host_qr_url TEXT;

ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS upi_id TEXT,
  ADD COLUMN IF NOT EXISTS upi_qr_url TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'uq_payments_session_participant'
  ) THEN
    ALTER TABLE payments ADD CONSTRAINT uq_payments_session_participant UNIQUE (session_id, participant_id);
  END IF;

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

-- ============================================================================
-- 3. AUTO-CREATE & BACKFILL PROFILES (Supports Email + Google OAuth)
-- ============================================================================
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

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Backfill any existing auth.users who do not have a profiles row yet
INSERT INTO public.profiles (id, name, email, avatar_url)
SELECT
  id,
  COALESCE(
    raw_user_meta_data->>'full_name',
    raw_user_meta_data->>'name',
    split_part(email, '@', 1),
    'User'
  ),
  email,
  COALESCE(
    raw_user_meta_data->>'avatar_url',
    raw_user_meta_data->>'picture'
  )
FROM auth.users
ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- 4. ENABLE & REPAIR RLS POLICIES ON ALL TABLES
-- ============================================================================
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE group_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE session_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE items ENABLE ROW LEVEL SECURITY;
ALTER TABLE item_allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE invite_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- PROFILES
DROP POLICY IF EXISTS "Users can view their own profile" ON profiles;
CREATE POLICY "Users can view their own profile"
  ON profiles FOR SELECT
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can insert their own profile" ON profiles;
CREATE POLICY "Users can insert their own profile"
  ON profiles FOR INSERT
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update their own profile" ON profiles;
CREATE POLICY "Users can update their own profile"
  ON profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- GROUPS
DROP POLICY IF EXISTS "Hosts can manage their own groups" ON groups;
CREATE POLICY "Hosts can manage their own groups"
  ON groups FOR ALL
  USING (auth.uid() = host_id)
  WITH CHECK (auth.uid() = host_id);

DROP POLICY IF EXISTS "Guests can view group name for active sessions" ON groups;
CREATE POLICY "Guests can view group name for active sessions"
  ON groups FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM sessions WHERE sessions.group_id = groups.id
    )
  );

-- GROUP MEMBERS
DROP POLICY IF EXISTS "Hosts can manage members of their groups" ON group_members;
CREATE POLICY "Hosts can manage members of their groups"
  ON group_members FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM groups WHERE groups.id = group_members.group_id AND groups.host_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM groups WHERE groups.id = group_members.group_id AND groups.host_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Guests can view member names in shared sessions" ON group_members;
CREATE POLICY "Guests can view member names in shared sessions"
  ON group_members FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM session_participants WHERE session_participants.group_member_id = group_members.id
    )
  );

-- SESSIONS
DROP POLICY IF EXISTS "Hosts can manage their sessions" ON sessions;
CREATE POLICY "Hosts can manage their sessions"
  ON sessions FOR ALL
  USING (auth.uid() = host_id)
  WITH CHECK (auth.uid() = host_id);

DROP POLICY IF EXISTS "Hosts can update their sessions" ON sessions;
CREATE POLICY "Hosts can update their sessions"
  ON sessions FOR UPDATE
  USING (auth.uid() = host_id)
  WITH CHECK (auth.uid() = host_id);

DROP POLICY IF EXISTS "Anyone can view session by ID" ON sessions;
CREATE POLICY "Anyone can view session by ID"
  ON sessions FOR SELECT
  USING (true);

-- SESSION PARTICIPANTS
DROP POLICY IF EXISTS "Hosts can manage participants" ON session_participants;
CREATE POLICY "Hosts can manage participants"
  ON session_participants FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM sessions WHERE sessions.id = session_participants.session_id AND sessions.host_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM sessions WHERE sessions.id = session_participants.session_id AND sessions.host_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Anyone can view participants" ON session_participants;
CREATE POLICY "Anyone can view participants"
  ON session_participants FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Participants can join" ON session_participants;
CREATE POLICY "Participants can join"
  ON session_participants FOR INSERT
  WITH CHECK (true);

DROP POLICY IF EXISTS "Participants and hosts can update participant status" ON session_participants;
CREATE POLICY "Participants and hosts can update participant status"
  ON session_participants FOR UPDATE
  USING (true)
  WITH CHECK (true);

-- ITEMS
DROP POLICY IF EXISTS "Hosts can manage items for their sessions" ON items;
CREATE POLICY "Hosts can manage items for their sessions"
  ON items FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM sessions WHERE sessions.id = items.session_id AND sessions.host_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM sessions WHERE sessions.id = items.session_id AND sessions.host_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Anyone can view items" ON items;
CREATE POLICY "Anyone can view items"
  ON items FOR SELECT
  USING (true);

-- ITEM ALLOCATIONS
DROP POLICY IF EXISTS "Hosts can manage allocations" ON item_allocations;
CREATE POLICY "Hosts can manage allocations"
  ON item_allocations FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM items
      JOIN sessions ON sessions.id = items.session_id
      WHERE items.id = item_allocations.item_id AND sessions.host_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM items
      JOIN sessions ON sessions.id = items.session_id
      WHERE items.id = item_allocations.item_id AND sessions.host_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Participants can manage allocations" ON item_allocations;
CREATE POLICY "Participants can manage allocations"
  ON item_allocations FOR ALL
  USING (true)
  WITH CHECK (true);

-- PAYMENTS
DROP POLICY IF EXISTS "Hosts can view payments" ON payments;
DROP POLICY IF EXISTS "Participants can view their own payments" ON payments;
DROP POLICY IF EXISTS "Hosts can manage payments" ON payments;
DROP POLICY IF EXISTS "Participants can insert payments" ON payments;
DROP POLICY IF EXISTS "Participants can update payments" ON payments;

CREATE POLICY "Anyone can view payments"
  ON payments FOR SELECT
  USING (true);

CREATE POLICY "Hosts can manage payments"
  ON payments FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM sessions WHERE sessions.id = payments.session_id AND sessions.host_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM sessions WHERE sessions.id = payments.session_id AND sessions.host_id = auth.uid()
    )
  );

CREATE POLICY "Participants can insert payments"
  ON payments FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Participants can update payments"
  ON payments FOR UPDATE
  USING (true)
  WITH CHECK (true);

-- ============================================================================
-- 5. CASCADE DELETES & PERFORMANCE INDEXES
-- ============================================================================
ALTER TABLE invite_tokens
  DROP CONSTRAINT IF EXISTS invite_tokens_participant_id_fkey,
  ADD CONSTRAINT invite_tokens_participant_id_fkey
    FOREIGN KEY (participant_id) REFERENCES session_participants(id) ON DELETE CASCADE;

ALTER TABLE payments
  DROP CONSTRAINT IF EXISTS payments_participant_id_fkey,
  ADD CONSTRAINT payments_participant_id_fkey
    FOREIGN KEY (participant_id) REFERENCES session_participants(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_groups_host_id ON groups(host_id);
CREATE INDEX IF NOT EXISTS idx_group_members_group_id ON group_members(group_id);
CREATE INDEX IF NOT EXISTS idx_sessions_group_id ON sessions(group_id);
CREATE INDEX IF NOT EXISTS idx_sessions_host_id ON sessions(host_id);
CREATE INDEX IF NOT EXISTS idx_session_participants_session_id ON session_participants(session_id);
CREATE INDEX IF NOT EXISTS idx_items_session_id ON items(session_id);
CREATE INDEX IF NOT EXISTS idx_item_allocations_item_id ON item_allocations(item_id);
CREATE INDEX IF NOT EXISTS idx_payments_session_participant ON payments(session_id, participant_id);
