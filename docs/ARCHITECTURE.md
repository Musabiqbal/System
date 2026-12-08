# SYSTEM — Architecture & Foundation Blueprint

## 1. Modular Application Architecture

```
src/
├── domain/                 # Pure TypeScript domain core (framework- & DB-agnostic)
│   ├── types.ts            # Authoritative entities across all 16 modules
│   ├── xp.ts               # Task XP formula (24..80), Levels/Titles, idempotent completion & undo
│   ├── efficiency.ts       # Daily Efficiency (frozen denominator), supportive copy, Season Rank (E..S)
│   ├── finance.ts          # Integer paise wallet math, split payments, savings transfers, rollover pools
│   ├── rewards.ts          # Dual XP ledger (Permanent vs Spendable Reward XP) & conversion limits
│   └── notifications.ts    # Quiet Hours window evaluation & alarm audio gating
├── db/
│   ├── demoSeed.ts         # Clearly marked DEMO_DATA dataset (never mixed silently with live user data)
│   └── supabaseClient.ts   # Typed Supabase client & repository contracts (ready for Module 2)
├── services/
│   ├── aiAssistantService.ts  # Gemini suggest-only interface (no silent mutations or hallucinated facts)
│   └── alarmAudioService.ts   # Web Audio synthesizer + Browser Notification permission wrapper
├── design-system/
│   ├── directions.ts       # 3 Gen Z Creative Technology visual directions (tokens, surfaces, typography)
│   └── DirectionBadge.tsx  # Shared technical annotation primitives
└── modules/                # Feature-sliced UI modules (Dashboard, Missions, Profile, Wallet, Notifications, etc.)
```

### Key Architectural Guarantees
1. **Cross-platform domain portability**: `src/domain/` contains zero DOM, React, or Supabase imports, allowing future React Native / mobile clients to share identical financial, XP, and rollover invariants.
2. **Integer Minor-Unit Currency (`paise`)**: All monetary amounts are stored and calculated in integer paise (`BIGINT` in PostgreSQL) to eliminate floating-point drift.
3. **Dual XP Ledger Separation**: `lifetime_xp` (permanent player level & attributes) is isolated from `spendable_reward_xp` (money reward economy) with an append-only `reward_xp_ledger`.
4. **Atomic Financial Operations**: Purchases, split payments, and budget pool deductions run inside `record_purchase_atomic` (`SECURITY INVOKER`) so wallet balances, pool balances, and reward XP stay strictly consistent.
5. **Demo vs Live Data Separation**: Demonstration seed data lives exclusively in `src/db/demoSeed.ts` with an explicit `DEMO MODE` banner so live user records are never confused with sample state.

---

## 2. Navigation Structure (Responsive Desktop + Mobile)

### Desktop Navigation (Left Adaptive Command Rail + Top Telemetry Bar)
- **Top Telemetry Bar**:
  - `SYSTEM // OS` brand mark & current Season badge (`S-01 · 14D`)
  - **Quick Capture** trigger (`⌘K` / `+ Quick Capture` — `< 5s` title-only Inbox entry)
  - **Visual Direction Switcher** (live preview across the 3 design directions)
  - Quiet Hours status indicator + Notification drawer button
- **Primary Rail (Grouped by Workflow)**:
  1. **Command**: Dashboard, Quick Capture, Task Inbox, Focus Mode
  2. **Progression**: Missions, Questlines & Goals, Player Profile, Seasons & Archives, Achievements
  3. **Economy**: Wallet & Ledger, Budget Pools & Reconsider, Reward Economy
  4. **Intelligence**: Analytics, AI Assistant, Notifications & Quiet Hours, Settings

### Mobile Navigation (Thumb-Zone First)
- **Bottom Sticky Bar (5 slots)**:
  1. `Dash` (Today & Efficiency)
  2. `Missions` (Planned + Inbox badge)
  3. **`+ Capture`** (Center elevated `< 5s` Quick Capture button)
  4. `Wallet` (Spendable cash/online + fast expense entry)
  5. `More` (Focus, Quests, Analytics, AI, Settings)

---

## 3. Staged Module Implementation Roadmap
1. **Phase 0 (Current)**: Architecture, PostgreSQL schema + RLS, pure domain engine + unit tests, navigation shell, and **3-direction Visual Design Explorer**.
2. **Module 2**: Supabase Auth & Repository persistence wiring (replacing demo seed when signed in).
3. **Module 3**: Lock final visual direction & polish Design System tokens.
4. **Module 4–6**: Full Missions CRUD, Inbox triage, Daily Plan Confirmation & Season Archives.
5. **Module 7**: Questlines, Boss Missions & Focus Mode timer + session notes.
6. **Module 8–10**: Wallet, Split Payments, Contacts (`Dad` default), Expected Income reconciliation, Rollover Budget Pools, Reconsider Budget & Reward Economy.
7. **Module 11–12**: Centralized Alarm/Quiet Hours Notifications, Recharts Analytics & Gemini AI Assistant.
