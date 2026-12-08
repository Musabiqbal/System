-- =============================================================================
-- SYSTEM — Migration: 0004_user_identity_dossier.sql
-- Adds structured "Who You Are" user dossier collected via profile setup & Max AI.
-- =============================================================================

ALTER TABLE public.player_profiles
  ADD COLUMN IF NOT EXISTS user_identity JSONB NOT NULL DEFAULT '{}'::jsonb;
