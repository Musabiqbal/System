-- =============================================================================
-- SYSTEM — Migration: 0003_max_memory_and_history.sql
-- Adds persistent AI conversation history, long-term memory notes for Max,
-- and optional savings locker goal target.
-- =============================================================================

ALTER TABLE public.wallets
  ADD COLUMN IF NOT EXISTS savings_goal_paise BIGINT;

CREATE TABLE IF NOT EXISTS public.ai_conversation_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'max')),
  content TEXT NOT NULL,
  provider_label TEXT NOT NULL DEFAULT 'Max',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_ai_conv_user_created ON public.ai_conversation_messages (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.ai_memory_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'user' CHECK (source IN ('user', 'max_observed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_ai_mem_user_created ON public.ai_memory_notes (user_id, created_at DESC);

ALTER TABLE public.ai_conversation_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_memory_notes ENABLE ROW LEVEL SECURITY;

CREATE POLICY ai_conv_select_own ON public.ai_conversation_messages
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
CREATE POLICY ai_conv_insert_own ON public.ai_conversation_messages
  FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY ai_conv_delete_own ON public.ai_conversation_messages
  FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id);

CREATE POLICY ai_mem_select_own ON public.ai_memory_notes
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
CREATE POLICY ai_mem_insert_own ON public.ai_memory_notes
  FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);
CREATE POLICY ai_mem_delete_own ON public.ai_memory_notes
  FOR DELETE TO authenticated USING ((SELECT auth.uid()) = user_id);
