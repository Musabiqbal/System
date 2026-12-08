-- =============================================================================
-- SYSTEM — Migration: 0002_themes_and_ai.sql
-- Adds XP-unlockable visual themes armory & AI suggestion audit log.
-- =============================================================================

ALTER TABLE public.player_profiles
  ADD COLUMN IF NOT EXISTS unlocked_themes TEXT[] NOT NULL DEFAULT ARRAY['workshop_blueprint'];

ALTER TABLE public.reward_xp_ledger
  DROP CONSTRAINT IF EXISTS reward_xp_ledger_source_type_check;

ALTER TABLE public.reward_xp_ledger
  ADD CONSTRAINT reward_xp_ledger_source_type_check
  CHECK (source_type IN ('mission_earn', 'mission_undo', 'discretionary_spend', 'theme_unlock'));

CREATE TABLE IF NOT EXISTS public.ai_suggestions_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  summary TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'dismissed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.ai_suggestions_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY ai_suggestions_log_select_own ON public.ai_suggestions_log
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
CREATE POLICY ai_suggestions_log_insert_own ON public.ai_suggestions_log
  FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY ai_suggestions_log_update_own ON public.ai_suggestions_log
  FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = user_id) WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY ai_suggestions_log_delete_own ON public.ai_suggestions_log
  FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id);
