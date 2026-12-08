-- =============================================================================
-- SYSTEM — Migration: 0005_user_workspaces.sql
-- Account-scoped workspace snapshot table for instant cloud sync across devices.
-- Enforces strict RLS via TO authenticated + (SELECT auth.uid()) = user_id.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.user_workspaces (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  workspace_state JSONB NOT NULL,
  active_direction TEXT NOT NULL DEFAULT 'workshop_blueprint',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.user_workspaces ENABLE ROW LEVEL SECURITY;

CREATE POLICY user_workspaces_select_own ON public.user_workspaces
  FOR SELECT TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY user_workspaces_insert_own ON public.user_workspaces
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY user_workspaces_update_own ON public.user_workspaces
  FOR UPDATE TO authenticated
  USING ((SELECT auth.uid()) = user_id)
  WITH CHECK ((SELECT auth.uid()) = user_id);

CREATE POLICY user_workspaces_delete_own ON public.user_workspaces
  FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id);
