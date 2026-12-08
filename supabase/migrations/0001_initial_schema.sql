-- =============================================================================
-- SYSTEM — Personal Life-Management OS
-- Migration: 0001_initial_schema.sql
-- PostgreSQL / Supabase schema with strict RLS, integer minor-unit currency,
-- dual XP ledgers, and atomic transaction safety.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ---------------------------------------------------------------------------
-- 1. PLAYER PROFILES & SETTINGS
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.player_profiles (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  callsign TEXT NOT NULL DEFAULT 'OPERATOR',
  lifetime_xp BIGINT NOT NULL DEFAULT 0 CHECK (lifetime_xp >= 0),
  level INTEGER NOT NULL DEFAULT 1 CHECK (level >= 1 AND level <= 100),
  title TEXT NOT NULL DEFAULT 'Awakening',
  attr_knowledge INTEGER NOT NULL DEFAULT 10 CHECK (attr_knowledge >= 0),
  attr_discipline INTEGER NOT NULL DEFAULT 10 CHECK (attr_discipline >= 0),
  attr_execution INTEGER NOT NULL DEFAULT 10 CHECK (attr_execution >= 0),
  attr_creativity INTEGER NOT NULL DEFAULT 10 CHECK (attr_creativity >= 0),
  attr_consistency INTEGER NOT NULL DEFAULT 10 CHECK (attr_consistency >= 0),
  spendable_reward_xp BIGINT NOT NULL DEFAULT 0 CHECK (spendable_reward_xp >= 0),
  xp_per_rupee INTEGER NOT NULL DEFAULT 10 CHECK (xp_per_rupee >= 1),
  daily_reward_cap_paise BIGINT NOT NULL DEFAULT 4000 CHECK (daily_reward_cap_paise >= 0),
  preferred_visual_direction TEXT NOT NULL DEFAULT 'workshop_blueprint',
  weekly_start_day SMALLINT NOT NULL DEFAULT 1 CHECK (weekly_start_day BETWEEN 0 AND 6),
  monthly_reset_day SMALLINT NOT NULL DEFAULT 1 CHECK (monthly_reset_day BETWEEN 1 AND 28),
  quiet_hours_enabled BOOLEAN NOT NULL DEFAULT true,
  quiet_hours_start TIME NOT NULL DEFAULT '22:30',
  quiet_hours_end TIME NOT NULL DEFAULT '07:00',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- 2. QUESTLINES, MILESTONES & BOSS MISSIONS
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.quests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  quest_type TEXT NOT NULL CHECK (quest_type IN ('main', 'side', 'milestone', 'boss')),
  progress_pct NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (progress_pct BETWEEN 0 AND 100),
  stages JSONB NOT NULL DEFAULT '[]'::jsonb,
  reward_preview TEXT,
  target_date DATE,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_quests_user_status ON public.quests (user_id, status);

-- ---------------------------------------------------------------------------
-- 3. MISSIONS & SUBTASKS
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.missions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  parent_quest_id UUID REFERENCES public.quests(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'Personal'
    CHECK (category IN ('Knowledge', 'Creation', 'Responsibility', 'Personal', 'Health', 'Social', 'Financial')),
  status TEXT NOT NULL DEFAULT 'Inbox'
    CHECK (status IN ('Inbox', 'Planned', 'In Progress', 'Completed', 'Postponed', 'Archived')),
  difficulty SMALLINT NOT NULL DEFAULT 2 CHECK (difficulty BETWEEN 1 AND 5),
  time_rating SMALLINT NOT NULL DEFAULT 2 CHECK (time_rating BETWEEN 1 AND 5),
  importance SMALLINT NOT NULL DEFAULT 2 CHECK (importance BETWEEN 1 AND 5),
  effort SMALLINT NOT NULL DEFAULT 2 CHECK (effort BETWEEN 1 AND 5),
  estimated_minutes INTEGER CHECK (estimated_minutes IS NULL OR estimated_minutes > 0),
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'critical')),
  scheduled_date DATE,
  deadline TIMESTAMPTZ,
  notes TEXT NOT NULL DEFAULT '',
  subtasks JSONB NOT NULL DEFAULT '[]'::jsonb,
  recurring_rule JSONB,
  is_reward_eligible BOOLEAN NOT NULL DEFAULT false,
  was_in_confirmed_plan BOOLEAN NOT NULL DEFAULT false,
  xp_awarded_snapshot INTEGER,
  reward_xp_awarded_snapshot INTEGER,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_missions_user_status_date ON public.missions (user_id, status, scheduled_date);
CREATE INDEX IF NOT EXISTS idx_missions_parent_quest ON public.missions (parent_quest_id) WHERE parent_quest_id IS NOT NULL;

-- ---------------------------------------------------------------------------
-- 4. DAILY EFFICIENCY SNAPSHOTS & SEASONS
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.daily_plan_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  plan_date DATE NOT NULL,
  is_confirmed BOOLEAN NOT NULL DEFAULT false,
  confirmed_at TIMESTAMPTZ,
  frozen_planned_xp INTEGER NOT NULL DEFAULT 0 CHECK (frozen_planned_xp >= 0),
  planned_mission_ids UUID[] NOT NULL DEFAULT '{}',
  revision_count INTEGER NOT NULL DEFAULT 0,
  revision_notes JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, plan_date)
);

CREATE TABLE IF NOT EXISTS public.seasons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  duration_type TEXT NOT NULL CHECK (duration_type IN ('7d', '14d', '30d', 'custom')),
  duration_days INTEGER NOT NULL CHECK (duration_days > 0),
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  archived_summary JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_seasons_user_active ON public.seasons (user_id, is_active);

-- ---------------------------------------------------------------------------
-- 5. FOCUS SESSIONS & ACHIEVEMENTS
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.focus_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  mission_id UUID REFERENCES public.missions(id) ON DELETE SET NULL,
  mode TEXT NOT NULL CHECK (mode IN ('25m', '50m', 'custom', 'no-timer')),
  planned_minutes INTEGER,
  elapsed_seconds INTEGER NOT NULL DEFAULT 0 CHECK (elapsed_seconds >= 0),
  status TEXT NOT NULL CHECK (status IN ('running', 'paused', 'completed', 'stopped_early')),
  notes TEXT NOT NULL DEFAULT '',
  ambience TEXT NOT NULL DEFAULT 'none',
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ended_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_focus_user_started ON public.focus_sessions (user_id, started_at DESC);

CREATE TABLE IF NOT EXISTS public.user_achievements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  unlocked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, code)
);

-- ---------------------------------------------------------------------------
-- 6. WALLET, CONTACTS, FINANCIAL LEDGER, BUDGET POOLS & REWARD XP LEDGER
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.wallets (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  cash_paise BIGINT NOT NULL DEFAULT 0 CHECK (cash_paise >= 0),
  online_paise BIGINT NOT NULL DEFAULT 0 CHECK (online_paise >= 0),
  savings_locker_paise BIGINT NOT NULL DEFAULT 0 CHECK (savings_locker_paise >= 0),
  savings_goal_paise BIGINT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.contacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  is_default BOOLEAN NOT NULL DEFAULT false,
  note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, name)
);

CREATE TABLE IF NOT EXISTS public.financial_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('expense', 'unavoidable_expense', 'income', 'savings_transfer')),
  total_amount_paise BIGINT NOT NULL CHECK (total_amount_paise > 0),
  payment_method TEXT NOT NULL CHECK (payment_method IN ('cash', 'online', 'split', 'savings_locker')),
  cash_delta_paise BIGINT NOT NULL DEFAULT 0,
  online_delta_paise BIGINT NOT NULL DEFAULT 0,
  savings_delta_paise BIGINT NOT NULL DEFAULT 0,
  category_or_reason TEXT NOT NULL,
  contact_id UUID REFERENCES public.contacts(id) ON DELETE SET NULL,
  notes TEXT NOT NULL DEFAULT '',
  reward_xp_delta BIGINT NOT NULL DEFAULT 0,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_fin_tx_user_date ON public.financial_transactions (user_id, occurred_at DESC);

CREATE TABLE IF NOT EXISTS public.expected_incomes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  contact_id UUID REFERENCES public.contacts(id) ON DELETE SET NULL,
  expected_date DATE NOT NULL,
  expected_amount_paise BIGINT NOT NULL CHECK (expected_amount_paise > 0),
  expected_payment_method TEXT NOT NULL CHECK (expected_payment_method IN ('cash', 'online')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'reconciled', 'missed')),
  actual_transaction_id UUID REFERENCES public.financial_transactions(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_expected_incomes_user_status ON public.expected_incomes (user_id, status, expected_date);

CREATE TABLE IF NOT EXISTS public.budget_pools (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  period TEXT NOT NULL CHECK (period IN ('daily', 'weekly', 'monthly')),
  cap_paise BIGINT NOT NULL DEFAULT 0 CHECK (cap_paise >= 0),
  remaining_paise BIGINT NOT NULL DEFAULT 0,
  rollover_paise BIGINT NOT NULL DEFAULT 0 CHECK (rollover_paise >= 0),
  last_reset_key TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, period)
);

CREATE TABLE IF NOT EXISTS public.budget_cap_adjustments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  period TEXT NOT NULL CHECK (period IN ('daily', 'weekly', 'monthly')),
  previous_cap_paise BIGINT NOT NULL,
  new_cap_paise BIGINT NOT NULL,
  preserved_balance_paise BIGINT NOT NULL,
  reason TEXT NOT NULL DEFAULT '',
  adjusted_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_cap_adj_user_date ON public.budget_cap_adjustments (user_id, adjusted_at DESC);

CREATE TABLE IF NOT EXISTS public.reward_xp_ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  delta_xp BIGINT NOT NULL,
  source_type TEXT NOT NULL CHECK (source_type IN ('mission_earn', 'mission_undo', 'discretionary_spend')),
  reason TEXT NOT NULL,
  reference_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_reward_xp_user_date ON public.reward_xp_ledger (user_id, created_at DESC);

-- ---------------------------------------------------------------------------
-- 7. NOTIFICATIONS
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  priority TEXT NOT NULL DEFAULT 'standard' CHECK (priority IN ('silent', 'standard', 'alarm')),
  category TEXT NOT NULL DEFAULT 'system',
  is_read BOOLEAN NOT NULL DEFAULT false,
  audio_suppressed_by_quiet_hours BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_notifications_user_created ON public.notifications (user_id, created_at DESC);

-- ---------------------------------------------------------------------------
-- 8. ROW-LEVEL SECURITY (RLS) ON ALL TABLES
-- ---------------------------------------------------------------------------
ALTER TABLE public.player_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.quests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.missions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_plan_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.seasons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.focus_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.financial_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expected_incomes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.budget_pools ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.budget_cap_adjustments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reward_xp_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Uniform per-user ownership policies using (SELECT auth.uid()) = user_id
DO $$
DECLARE
  tbl TEXT;
  tables TEXT[] := ARRAY[
    'player_profiles', 'quests', 'missions', 'daily_plan_snapshots',
    'seasons', 'focus_sessions', 'user_achievements', 'wallets',
    'contacts', 'financial_transactions', 'expected_incomes',
    'budget_pools', 'budget_cap_adjustments', 'reward_xp_ledger', 'notifications'
  ];
BEGIN
  FOREACH tbl IN ARRAY tables LOOP
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);',
      tbl || '_select_own', tbl
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);',
      tbl || '_insert_own', tbl
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);',
      tbl || '_update_own', tbl
    );
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id);',
      tbl || '_delete_own', tbl
    );
  END LOOP;
END $$;

-- ---------------------------------------------------------------------------
-- 9. ATOMIC PURCHASE RPC (SECURITY INVOKER — RESPECTS RLS)
-- Validates split sums, deducts cash/online once, deducts all 3 pools once,
-- and applies reward XP deduction only for discretionary purchases.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.record_purchase_atomic(
  p_total_amount_paise BIGINT,
  p_payment_method TEXT,
  p_cash_paise BIGINT,
  p_online_paise BIGINT,
  p_is_unavoidable BOOLEAN,
  p_category_or_reason TEXT,
  p_notes TEXT DEFAULT ''
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
DECLARE
  v_user_id UUID := (SELECT auth.uid());
  v_wallet public.wallets%ROWTYPE;
  v_profile public.player_profiles%ROWTYPE;
  v_tx_id UUID;
  v_xp_cost BIGINT := 0;
  v_xp_deducted BIGINT := 0;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF p_total_amount_paise <= 0 THEN
    RAISE EXCEPTION 'Total amount must be positive';
  END IF;

  IF p_payment_method = 'cash' THEN
    p_cash_paise := p_total_amount_paise;
    p_online_paise := 0;
  ELSIF p_payment_method = 'online' THEN
    p_cash_paise := 0;
    p_online_paise := p_total_amount_paise;
  ELSIF p_payment_method = 'split' THEN
    IF p_cash_paise < 0 OR p_online_paise < 0 OR (p_cash_paise + p_online_paise) <> p_total_amount_paise THEN
      RAISE EXCEPTION 'Split contributions must sum to total amount';
    END IF;
  ELSE
    RAISE EXCEPTION 'Invalid payment method';
  END IF;

  SELECT * INTO v_wallet FROM public.wallets WHERE user_id = v_user_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Wallet not initialized';
  END IF;

  IF v_wallet.cash_paise < p_cash_paise OR v_wallet.online_paise < p_online_paise THEN
    RAISE EXCEPTION 'Insufficient wallet balance';
  END IF;

  UPDATE public.wallets
  SET cash_paise = cash_paise - p_cash_paise,
      online_paise = online_paise - p_online_paise,
      updated_at = now()
  WHERE user_id = v_user_id;

  -- Deduct full purchase ONCE from each of daily, weekly, monthly pools
  UPDATE public.budget_pools
  SET remaining_paise = remaining_paise - p_total_amount_paise,
      updated_at = now()
  WHERE user_id = v_user_id
    AND period IN ('daily', 'weekly', 'monthly');

  IF NOT p_is_unavoidable THEN
    SELECT * INTO v_profile FROM public.player_profiles WHERE user_id = v_user_id FOR UPDATE;
    v_xp_cost := CEIL((p_total_amount_paise::NUMERIC / 100.0) * GREATEST(1, v_profile.xp_per_rupee));
    v_xp_deducted := LEAST(v_profile.spendable_reward_xp, v_xp_cost);

    IF v_xp_deducted > 0 THEN
      UPDATE public.player_profiles
      SET spendable_reward_xp = spendable_reward_xp - v_xp_deducted,
          updated_at = now()
      WHERE user_id = v_user_id;
    END IF;
  END IF;

  INSERT INTO public.financial_transactions (
    user_id, kind, total_amount_paise, payment_method,
    cash_delta_paise, online_delta_paise, savings_delta_paise,
    category_or_reason, notes, reward_xp_delta
  )
  VALUES (
    v_user_id,
    CASE WHEN p_is_unavoidable THEN 'unavoidable_expense' ELSE 'expense' END,
    p_total_amount_paise,
    p_payment_method,
    -p_cash_paise,
    -p_online_paise,
    0,
    p_category_or_reason,
    COALESCE(p_notes, ''),
    -v_xp_deducted
  )
  RETURNING id INTO v_tx_id;

  IF v_xp_deducted > 0 THEN
    INSERT INTO public.reward_xp_ledger (user_id, delta_xp, source_type, reason, reference_id)
    VALUES (v_user_id, -v_xp_deducted, 'discretionary_spend', p_category_or_reason, v_tx_id);
  END IF;

  RETURN v_tx_id;
END;
$$;
