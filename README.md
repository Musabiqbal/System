# SYSTEM — Personal Life-Management Operating System (`v0.2.0`)

![Built with AI](https://img.shields.io/badge/Built%20with-AI%20Assistance-0047FF?style=flat-square)
![TypeScript](https://img.shields.io/badge/TypeScript-React%20%2B%20Vite-FF4D00?style=flat-square)

**Practical first. Engaging second. Visually memorable throughout.**

> Designed and built collaboratively with AI assistance (Google Antigravity) to combine practical daily planning, integer-safe personal finance, XP-driven progression, and an interactive AI hamster manager (**Max**).

## Quick Start

```powershell
npm.cmd install
npm.cmd test
npm.cmd run build
npm.cmd run dev
```

Or launch the built production preview server:

```powershell
npm.cmd run preview
```

## Windows Desktop App

Run **SYSTEM** directly as a native Windows desktop application without starting a separate localhost server:

- **Install or run portable `.exe`**: Download the latest `SYSTEM Setup 0.2.0.exe` (Windows installer) or `SYSTEM 0.2.0.exe` (standalone portable executable) from [GitHub Releases](https://github.com/Musabiqbal/System/releases).
- **Run from source in Electron**:

```powershell
npm.cmd run app:start
```

- **Build Windows `.exe` installer & portable app**:

```powershell
npm.cmd run app:build
```

Built binaries are output to `release/` (`SYSTEM Setup 0.2.0.exe` and `SYSTEM 0.2.0.exe`). The desktop wrapper serves the offline production bundle from `app://system.local/index.html` and includes native speech synthesis (`/api/tts`) plus local Ollama bridging (`/api/ollama/*`).

## Email Sign-In & Sync

- Click **Sign In** in the top bar (or under **Max AI & Config → Account & Sync**) to create an account or sign in with email and password.
- Works immediately out of the box with **per-email isolated local workspaces**, hashed credentials, saved-account quick fill/removal, and password reset.
- To enable multi-device PostgreSQL sync via **Supabase**, copy `.env.example` to `.env.local`, provide `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`, and apply `supabase/migrations/0001`–`0005`.

## Core Capabilities

- **Missions, Quick Capture (<5s) & Task Inbox** — D/T/I/E XP calculation (`24..80` XP), idempotent completion/undo, subtasks, recurring schedules, and search/category filters.
- **Permanent Progression & Reward Economy** — Lifetime XP & Levels (`Awakening` through `Transcendent`) strictly separated from Spendable Reward XP; **Inventive Field Zine** unlocked by default plus 4 XP-unlockable visual themes in **Theme Armory**.
- **Frozen Daily Efficiency & Season Archives** — Fair denominator locking, supportive messaging, configurable 7/14/30-day seasons, and live Season Rank (`E`..`S`).
- **Wallet & Independent Rollover Pools** — Integer `paise` accounting across Cash, Online, Savings Locker, split payments, expected income reconciliation, and prospective cap adjustments.
- **Max AI Systems Manager** — Single animated multi-scene hamster companion (`Wheel Sprint`, `Code Terminal`, `Espresso`, `Audit Scan`, `Flow State`, `Cheer Flip`), auto-collected `"Who You Are"` user dossier, Daily Briefing, Reality Check, natural neural speech (`/api/tts`), and Ollama (`qwen2.5:3b`) / Gemini / built-in AI support.

## Project Layout

- `src/domain/` — Pure TypeScript business rules & `vitest` unit suite (`src/domain/__tests__/`)
- `src/db/` — Clean workspace factory, account-scoped auth/storage repository & optional Supabase client
- `src/services/` — Max AI grounding engine, multi-provider router, conversational identity extractor, neural voice & quiet-hours alarms
- `src/design-system/` — 5 visual themes (`Inventive Field Zine` default, `Cyan Lab Noir`, `Workshop Blueprint`, `Solaris Sketchpad`, `Midnight Circuit`)
- `src/modules/` — Command Dashboard, Missions, Focus Mode, Wallet & Theme Armory, Quests & Analytics, Auth & Profile Setup, Max AI Hub, Notifications
- `electron/` — Electron desktop main and preload runtime (`app://system.local`, neural TTS, and local Ollama bridge)
- `build/` — Windows desktop icon assets (`icon.png`, `icon.ico`)
- `supabase/migrations/` — `0001_initial_schema.sql` through `0005_user_workspaces.sql`
