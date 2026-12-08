import { useEffect, useState } from 'react';
import {
  Bot,
  CheckSquare,
  Compass,
  LayoutDashboard,
  Lock,
  Mail,
  Palette,
  Plus,
  Timer,
  UserCheck,
  Wallet,
} from 'lucide-react';
import {
  advanceBudgetPoolPeriod,
  applyProspectiveCapChange,
  applyPurchaseToWalletAndPools,
  archiveCurrentSeason,
  calculateDailyEfficiency,
  calculateRewardXpCostForPurchase,
  completeMissionIdempotent,
  confirmDailyPlan,
  evaluateAchievements,
  isWithinQuietHours,
  purchaseThemeUnlock,
  transferBetweenWalletAndSavings,
  undoMissionCompletion,
  type AiChatMessage,
  type AiSuggestion,
  type Mission,
  type MissionCategory,
  type MissionRatings,
  type PaymentMethod,
  type PoolPeriod,
  type SeasonConfig,
  type SystemNotification,
  type UserIdentityDossier,
  type VisualDirectionId,
} from './domain';
import {
  getActiveAuthSession,
  loadPersistedDirection,
  loadPersistedState,
  restoreSupabaseSession,
  savePersistedDirection,
  savePersistedState,
  signOutAccount,
  syncWorkspaceToCloud,
  type ActiveAccountSession,
} from './db/storageRepository';
import { VISUAL_DIRECTIONS } from './design-system/directions';
import { DashboardOverview, type MainRoute } from './modules/dashboard/DashboardOverview';
import { MissionsWorkspace } from './modules/missions/MissionsWorkspace';
import { FocusModeView } from './modules/focus/FocusModeView';
import { WalletWorkspace, type WalletSubTab } from './modules/wallet/WalletWorkspace';
import { ProgressAndAnalyticsView } from './modules/analytics/ProgressAndAnalyticsView';
import { HamsterAiHub } from './modules/ai-hamster/HamsterAiHub';
import { HamsterCompanionDock } from './modules/ai-hamster/HamsterCompanionDock';
import type { HamsterContextProp, HamsterMood } from './modules/ai-hamster/HamsterMascotSvg';
import type { MaxSystemSnapshot } from './services/aiAssistantService';
import { NotificationCenterPanel } from './modules/notifications/NotificationCenterPanel';
import {
  PersonalProfileModal,
  toPaiseOrZero,
  type PersonalProfileFormData,
} from './modules/onboarding/PersonalProfileModal';
import { EmailAuthModal } from './modules/onboarding/EmailAuthModal';

export function App() {
  const [activeSession, setActiveSession] = useState<ActiveAccountSession | null>(
    getActiveAuthSession,
  );
  const [state, setState] = useState(() => loadPersistedState());
  const [direction, setDirection] = useState<VisualDirectionId>(() => loadPersistedDirection());
  const [route, setRoute] = useState<MainRoute>('dashboard');
  const [focusTargetMissionId, setFocusTargetMissionId] = useState<string | undefined>(undefined);
  const [walletSubTab, setWalletSubTab] = useState<WalletSubTab>('spend');
  const [settingsSubTab, setSettingsSubTab] = useState<'ai' | 'alerts'>('ai');
  const [authModalOpen, setAuthModalOpen] = useState(false);

  useEffect(() => {
    void restoreSupabaseSession().then((restored) => {
      if (restored) {
        setActiveSession(restored.session);
        setState(restored.workspaceState);
        setDirection(restored.direction);
      }
    });
  }, []);

  useEffect(() => {
    savePersistedState(state, activeSession?.email ?? null);
    if (activeSession?.mode === 'supabase') {
      void syncWorkspaceToCloud(state, direction, activeSession);
    }
  }, [state, direction, activeSession]);

  useEffect(() => {
    savePersistedDirection(direction, activeSession?.email ?? null);
  }, [direction, activeSession]);

  const [hamsterMood, setHamsterMood] = useState<HamsterMood>('idle');
  const [hamsterStatus, setHamsterStatus] = useState<string>('');
  const [pendingSuggestions, setPendingSuggestions] = useState<AiSuggestion[]>([]);

  const [mobileCaptureOpen, setMobileCaptureOpen] = useState(false);
  const [mobileCaptureText, setMobileCaptureText] = useState('');
  const [profileModalOpen, setProfileModalOpen] = useState(false);

  const tokens = VISUAL_DIRECTIONS[direction];
  const isLockedPreview = !state.unlockedThemes.includes(direction);
  const isQuietNow = isWithinQuietHours(new Date(), state.quietHours);

  const todayMissions = state.missions.filter(
    (m) =>
      m.status === 'Planned' ||
      m.status === 'In Progress' ||
      (m.status === 'Completed' && m.scheduledDate === state.dailyPlan.date),
  );
  const dailyEfficiency = calculateDailyEfficiency(state.dailyPlan, todayMissions);
  const inboxCount = state.missions.filter((m) => m.status === 'Inbox').length;

  const celebrateBriefly = (msg: string) => {
    setHamsterMood('celebrating');
    setHamsterStatus(msg);
    window.setTimeout(() => {
      setHamsterMood(isQuietNow ? 'sleeping' : 'idle');
      setHamsterStatus('');
    }, 2600);
  };

  const handleCaptureTitle = (title: string) => {
    const newMission: Mission = {
      id: `m-${Date.now()}`,
      title,
      category: 'Personal',
      ratings: { difficulty: 2, time: 2, importance: 2, effort: 2 },
      priority: 'medium',
      status: 'Inbox',
      subtasks: [],
      isRewardEligible: false,
      wasInConfirmedPlan: false,
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({ ...prev, missions: [newMission, ...prev.missions] }));
    setHamsterStatus(`Captured "${title}" → Inbox`);
  };

  const handleToggleComplete = (missionId: string) => {
    setState((prev) => {
      const target = prev.missions.find((m) => m.id === missionId);
      if (!target) return prev;

      if (target.status === 'Completed') {
        const undone = undoMissionCompletion(target, prev.player, 'Planned');
        setHamsterStatus(`Reverted ${undone.revertedPermanentXp} XP cleanly`);
        return {
          ...prev,
          player: undone.profile,
          missions: prev.missions.map((m) => (m.id === missionId ? undone.mission : m)),
          rewardXpLedger:
            undone.revertedRewardXp > 0
              ? [
                  {
                    id: `rxp-undo-${Date.now()}`,
                    deltaXp: -undone.revertedRewardXp,
                    reason: `Undid mission: ${target.title}`,
                    sourceType: 'mission_undo',
                    referenceId: target.id,
                    createdAt: new Date().toISOString(),
                  },
                  ...prev.rewardXpLedger,
                ]
              : prev.rewardXpLedger,
        };
      }

      const completed = completeMissionIdempotent(target, prev.player, new Date().toISOString());
      if (!completed.applied) return prev;
      const nextMissions = prev.missions.map((m) => (m.id === missionId ? completed.mission : m));
      const achEval = evaluateAchievements({
        achievements: prev.achievements,
        missions: nextMissions,
        quests: prev.quests,
        focusMinutesTotal: prev.focusMinutesTotal,
        nowIso: new Date().toISOString(),
      });
      const achNote =
        achEval.newlyUnlocked.length > 0
          ? ` · Unlocked ${achEval.newlyUnlocked[0].name}!`
          : '';
      celebrateBriefly(`+${completed.awardedPermanentXp} XP earned${achNote}`);
      return {
        ...prev,
        player: completed.profile,
        missions: nextMissions,
        achievements: achEval.achievements,
        rewardXpLedger:
          completed.awardedRewardXp > 0
            ? [
                {
                  id: `rxp-earn-${Date.now()}`,
                  deltaXp: completed.awardedRewardXp,
                  reason: `Completed work mission: ${target.title}`,
                  sourceType: 'mission_earn',
                  referenceId: target.id,
                  createdAt: new Date().toISOString(),
                },
                ...prev.rewardXpLedger,
              ]
            : prev.rewardXpLedger,
      };
    });
  };

  const handleToggleSubtask = (missionId: string, subtaskId: string) => {
    setState((prev) => ({
      ...prev,
      missions: prev.missions.map((m) =>
        m.id === missionId
          ? {
              ...m,
              subtasks: m.subtasks.map((st) =>
                st.id === subtaskId ? { ...st, completed: !st.completed } : st,
              ),
            }
          : m,
      ),
    }));
  };

  const handleConfirmPlan = () => {
    setState((prev) => {
      const planned = prev.missions.filter(
        (m) => m.status === 'Planned' || m.status === 'In Progress',
      );
      const snapshot = confirmDailyPlan(prev.dailyPlan.date, planned, prev.dailyPlan);
      return {
        ...prev,
        dailyPlan: snapshot,
        missions: prev.missions.map((m) =>
          planned.some((p) => p.id === m.id) ? { ...m, wasInConfirmedPlan: true } : m,
        ),
      };
    });
    celebrateBriefly('Daily plan locked!');
  };

  const handleRecordExpense = (params: {
    amountPaise: number;
    paymentMethod: PaymentMethod;
    cashPaise: number;
    onlinePaise: number;
    isUnavoidable: boolean;
    reason: string;
  }): string | null => {
    let errorMsg: string | null = null;
    setState((prev) => {
      const result = applyPurchaseToWalletAndPools({
        balances: prev.wallet,
        pools: prev.pools,
        totalAmountPaise: params.amountPaise,
        paymentMethod: params.paymentMethod,
        split:
          params.paymentMethod === 'split'
            ? { cashPaise: params.cashPaise, onlinePaise: params.onlinePaise }
            : undefined,
      });
      if (!result.ok) {
        errorMsg = result.error;
        return prev;
      }
      const xpEval = calculateRewardXpCostForPurchase({
        amountPaise: params.amountPaise,
        isUnavoidable: params.isUnavoidable,
        xpPerRupee: prev.rewardConfig.xpPerRupee,
        currentSpendableRewardXp: prev.player.spendableRewardXp,
      });
      return {
        ...prev,
        wallet: result.balances,
        pools: result.pools,
        player: { ...prev.player, spendableRewardXp: xpEval.nextSpendableRewardXp },
        rewardXpLedger:
          xpEval.xpToDeduct > 0
            ? [
                {
                  id: `rxp-spend-${Date.now()}`,
                  deltaXp: -xpEval.xpToDeduct,
                  reason: params.reason,
                  sourceType: 'discretionary_spend',
                  createdAt: new Date().toISOString(),
                },
                ...prev.rewardXpLedger,
              ]
            : prev.rewardXpLedger,
        transactions: [
          {
            id: `tx-${Date.now()}`,
            kind: params.isUnavoidable ? 'unavoidable_expense' : 'expense',
            totalAmountPaise: params.amountPaise,
            paymentMethod: params.paymentMethod,
            cashDeltaPaise: -result.cashDeductedPaise,
            onlineDeltaPaise: -result.onlineDeductedPaise,
            savingsDeltaPaise: 0,
            categoryOrReason: params.reason,
            rewardXpDelta: -xpEval.xpToDeduct,
            occurredAt: new Date().toISOString(),
          },
          ...prev.transactions,
        ],
      };
    });
    return errorMsg;
  };

  const handleUnlockTheme = (themeId: VisualDirectionId) => {
    setState((prev) => {
      const res = purchaseThemeUnlock({
        themeId,
        unlockedThemes: prev.unlockedThemes,
        profile: prev.player,
        nowIso: new Date().toISOString(),
      });
      if (!res.ok) {
        setHamsterStatus(res.error);
        return prev;
      }
      setDirection(themeId);
      celebrateBriefly('New theme unlocked!');
      return {
        ...prev,
        unlockedThemes: res.unlockedThemes,
        player: res.profile,
        rewardXpLedger: res.ledgerEntry
          ? [res.ledgerEntry, ...prev.rewardXpLedger]
          : prev.rewardXpLedger,
      };
    });
  };

  const handleApproveSuggestion = (s: AiSuggestion) => {
    if (s.kind === 'classification' && s.payload) {
      const p = s.payload as {
        createTitle?: string;
        missionId?: string;
        category?: MissionCategory;
        ratings?: MissionRatings;
        isRewardEligible?: boolean;
      };
      if (p.createTitle) {
        handleCaptureTitle(p.createTitle);
      } else if (p.missionId && p.category && p.ratings) {
        setState((prev) => ({
          ...prev,
          missions: prev.missions.map((m) =>
            m.id === p.missionId
              ? {
                  ...m,
                  category: p.category!,
                  ratings: p.ratings!,
                  isRewardEligible: Boolean(p.isRewardEligible),
                  status: 'Planned',
                  scheduledDate: prev.dailyPlan.date,
                }
              : m,
          ),
        }));
      }
    } else if (s.kind === 'subtasks' && s.payload) {
      const p = s.payload as { missionId: string; subtasks: string[] };
      setState((prev) => ({
        ...prev,
        missions: prev.missions.map((m) =>
          m.id === p.missionId
            ? {
                ...m,
                subtasks: [
                  ...m.subtasks,
                  ...p.subtasks.map((t, i) => ({
                    id: `ai-st-${Date.now()}-${i}`,
                    title: t,
                    completed: false,
                  })),
                ],
              }
            : m,
        ),
      }));
    } else if (s.kind === 'budget_reconsider' && s.payload) {
      const p = s.payload as { suggestedDailyCapPaise: number };
      setState((prev) => {
        const revised = applyProspectiveCapChange(
          prev.pools.daily,
          p.suggestedDailyCapPaise,
          'Approved Max AI Reconsider Budget suggestion',
          new Date().toISOString(),
          `adj-${Date.now()}`,
        );
        return {
          ...prev,
          pools: { ...prev.pools, daily: revised.pool },
          capHistory: [revised.record, ...prev.capHistory],
        };
      });
    } else if (s.kind === 'daily_plan' && s.payload) {
      const p = s.payload as { missionIds: string[] };
      const idSet = new Set(p.missionIds);
      setState((prev) => {
        const nextMissions = prev.missions.map((m) =>
          idSet.has(m.id)
            ? {
                ...m,
                status: 'Planned' as const,
                scheduledDate: prev.dailyPlan.date,
                wasInConfirmedPlan: true,
              }
            : m,
        );
        const planned = nextMissions.filter((m) => idSet.has(m.id));
        return {
          ...prev,
          missions: nextMissions,
          dailyPlan: confirmDailyPlan(prev.dailyPlan.date, planned, prev.dailyPlan),
        };
      });
    } else if (s.kind === 'memory_note' && s.payload) {
      const p = s.payload as { memoryContent: string };
      setState((prev) => ({
        ...prev,
        aiMemoryNotes: [
          {
            id: `mem-${Date.now()}`,
            content: p.memoryContent,
            source: 'user',
            createdAt: new Date().toISOString(),
          },
          ...prev.aiMemoryNotes,
        ],
      }));
    }

    setPendingSuggestions((prev) =>
      prev.map((item) => (item.id === s.id ? { ...item, status: 'accepted' } : item)),
    );
    celebrateBriefly('Suggestion applied!');
  };

  const navItems: { id: MainRoute; label: string; icon: typeof LayoutDashboard; badge?: number }[] = [
    { id: 'dashboard', label: 'Command', icon: LayoutDashboard },
    { id: 'missions', label: 'Missions', icon: CheckSquare, badge: inboxCount || undefined },
    { id: 'focus', label: 'Focus', icon: Timer },
    { id: 'wallet', label: 'Wallet & XP', icon: Wallet },
    { id: 'progress', label: 'Quests & Stats', icon: Compass },
    { id: 'ai_settings', label: 'Max AI & Config', icon: Bot },
  ];

  const maxSnapshot: MaxSystemSnapshot = {
    player: state.player,
    unlockedThemes: state.unlockedThemes,
    missions: state.missions,
    dailyPlan: state.dailyPlan,
    quests: state.quests,
    achievements: state.achievements,
    wallet: state.wallet,
    savingsGoalPaise: state.savingsGoalPaise,
    contacts: state.contacts,
    transactions: state.transactions,
    expectedIncomes: state.expectedIncomes,
    pools: state.pools,
    capHistory: state.capHistory,
    rewardXpLedger: state.rewardXpLedger,
    season: state.season,
    seasonArchives: state.seasonArchives,
    efficiencyPct: dailyEfficiency.efficiencyPct,
    focusMinutesTotal: state.focusMinutesTotal,
    aiMemoryNotes: state.aiMemoryNotes,
    recentConversation: state.aiConversation,
    userIdentity: state.userIdentity,
  };

  const handleUpdateUserIdentity = (next: UserIdentityDossier, capturedFields: string[]) => {
    setState((prev) => ({
      ...prev,
      userIdentity: next,
    }));
    if (capturedFields.length > 0) {
      celebrateBriefly(`Max noted: ${capturedFields.join(', ')}`);
    }
  };

  const handleAppendChatMessage = (msg: AiChatMessage) => {
    setState((prev) => ({
      ...prev,
      aiConversation: [...prev.aiConversation.slice(-39), msg],
    }));
  };

  const effectiveMood: HamsterMood =
    hamsterMood !== 'idle' ? hamsterMood : isQuietNow ? 'sleeping' : 'idle';

  const contextProp: HamsterContextProp =
    route === 'dashboard'
      ? 'command'
      : route === 'missions'
        ? 'missions'
        : route === 'focus'
          ? 'focus'
          : route === 'wallet'
            ? 'wallet'
            : route === 'progress'
              ? 'progress'
              : 'ai';

  return (
    <div className={`min-h-screen flex flex-col transition-colors duration-300 ${tokens.canvasClass}`}>
      {/* Clean Top Bar */}
      <header className={`${tokens.topBarClass} sticky top-0 z-30 px-4 py-2.5`}>
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="font-display font-bold text-lg tracking-tight">SYSTEM</span>
            {isLockedPreview && (
              <span className={`${tokens.badgeClass} ${tokens.tagRedClass} flex items-center gap-1`}>
                <Lock className="w-3 h-3" />
                Preview Mode
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {activeSession ? (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className={`${tokens.secondaryButtonClass} px-2.5 py-1 flex items-center gap-1.5`}
                title={`Signed in as ${activeSession.email}`}
              >
                <Mail className="w-3.5 h-3.5" />
                <span className="max-w-[140px] truncate">{state.player.callsign}</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(true)}
                  className={`${tokens.primaryButtonClass} px-2.5 py-1 flex items-center gap-1.5`}
                  title="Sign in or create account with email"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>Sign In</span>
                </button>
                <button
                  type="button"
                  onClick={() => setProfileModalOpen(true)}
                  className={`${tokens.secondaryButtonClass} px-2.5 py-1 flex items-center gap-1.5`}
                  title="Set up your name, balances & info"
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Profile</span>
                </button>
              </>
            )}
            <span className={`hidden sm:inline font-mono text-xs ${tokens.textMuted}`}>
              {state.player.spendableRewardXp} R-XP
            </span>
            <button
              type="button"
              onClick={() => {
                setRoute('wallet');
                setWalletSubTab('themes');
              }}
              className={`${tokens.secondaryButtonClass} px-2.5 py-1 flex items-center gap-1.5`}
              title="Open Theme Armory"
            >
              <Palette className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{tokens.name}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Responsive Shell */}
      <div className="flex-1 max-w-6xl w-full mx-auto flex">
        {/* Clean Sticky Left Command Rail (always above fold & above main stacking context) */}
        <aside
          className={`${tokens.railClass} hidden md:flex flex-col w-56 shrink-0 p-3 gap-1 sticky top-[53px] h-[calc(100vh-53px)] z-40`}
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = route === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setRoute(item.id)}
                className={`flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition ${
                  active
                    ? tokens.primaryButtonClass
                    : `hover:bg-current/5 ${tokens.textSecondary}`
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.badge && (
                  <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-full bg-orange-500 text-white">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}

          <div className="mt-auto pt-3">
            <HamsterCompanionDock
              variant="rail"
              mood={effectiveMood}
              contextProp={contextProp}
              quietHours={state.quietHours}
              statusLine={hamsterStatus || undefined}
              tokens={tokens}
              snapshot={maxSnapshot}
              conversation={state.aiConversation}
              pendingSuggestions={pendingSuggestions}
              onAppendChatMessage={handleAppendChatMessage}
              onAddSuggestion={(s) => setPendingSuggestions((prev) => [s, ...prev])}
              onApproveSuggestion={handleApproveSuggestion}
              onDismissSuggestion={(id) =>
                setPendingSuggestions((prev) =>
                  prev.map((item) => (item.id === id ? { ...item, status: 'dismissed' } : item)),
                )
              }
              onSetMood={setHamsterMood}
              onUpdateUserIdentity={handleUpdateUserIdentity}
              onLaunchFocus={(missionId) => {
                setFocusTargetMissionId(missionId);
                setRoute('focus');
                setHamsterMood('focus');
              }}
            />
          </div>
        </aside>

        {/* Spacious Content Surface */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-28 md:pb-24 min-w-0">
          {route === 'dashboard' && (
            <DashboardOverview
              player={state.player}
              userName={state.userIdentity.fullName}
              focusMinutesTotal={state.focusMinutesTotal}
              missions={state.missions}
              dailyPlan={state.dailyPlan}
              quests={state.quests}
              wallet={state.wallet}
              pools={state.pools}
              tokens={tokens}
              onCaptureTitle={handleCaptureTitle}
              onToggleComplete={handleToggleComplete}
              onToggleSubtask={handleToggleSubtask}
              onUpdateMission={(id, patch) =>
                setState((prev) => ({
                  ...prev,
                  missions: prev.missions.map((m) => (m.id === id ? { ...m, ...patch } : m)),
                }))
              }
              onConfirmPlan={handleConfirmPlan}
              onOpenThemes={() => {
                setRoute('wallet');
                setWalletSubTab('themes');
              }}
              onFocusMission={(missionId) => {
                setFocusTargetMissionId(missionId);
                setRoute('focus');
              }}
              onNavigate={setRoute}
            />
          )}

          {route === 'missions' && (
            <MissionsWorkspace
              missions={state.missions}
              todayDate={state.dailyPlan.date}
              isPlanConfirmed={state.dailyPlan.isConfirmed}
              tokens={tokens}
              onToggleComplete={handleToggleComplete}
              onToggleSubtask={handleToggleSubtask}
              onCreateMission={(draft) =>
                setState((prev) => ({
                  ...prev,
                  missions: [
                    { ...draft, id: `m-${Date.now()}`, createdAt: new Date().toISOString() },
                    ...prev.missions,
                  ],
                }))
              }
              onUpdateMission={(id, patch) =>
                setState((prev) => ({
                  ...prev,
                  missions: prev.missions.map((m) => (m.id === id ? { ...m, ...patch } : m)),
                }))
              }
              onDeleteMission={(id) =>
                setState((prev) => ({
                  ...prev,
                  missions: prev.missions.filter((m) => m.id !== id),
                }))
              }
              onConvertToQuest={(mission) => {
                setState((prev) => ({
                  ...prev,
                  quests: [
                    {
                      id: `q-${Date.now()}`,
                      title: mission.title,
                      description: mission.description || 'Converted from Inbox mission.',
                      type: 'side',
                      progressPct: 0,
                      stages: [
                        { id: 'qs-1', title: 'Initial milestone', completed: false },
                        { id: 'qs-2', title: 'Final review', completed: false },
                      ],
                    },
                    ...prev.quests,
                  ],
                  missions: prev.missions.map((m) =>
                    m.id === mission.id ? { ...m, status: 'Archived' } : m,
                  ),
                }));
                celebrateBriefly('Converted to Questline!');
              }}
              onConfirmPlan={handleConfirmPlan}
            />
          )}

          {route === 'focus' && (
            <FocusModeView
              missions={state.missions}
              initialMissionId={focusTargetMissionId}
              tokens={tokens}
              onFocusStateChange={(active) => setHamsterMood(active ? 'focus' : 'idle')}
              onToggleMissionComplete={handleToggleComplete}
              onAppendMissionNote={(missionId, note) =>
                setState((prev) => ({
                  ...prev,
                  missions: prev.missions.map((m) =>
                    m.id === missionId
                      ? { ...m, notes: m.notes ? `${m.notes}\n• Focus note: ${note}` : `Focus note: ${note}` }
                      : m,
                  ),
                }))
              }
              onSessionComplete={(mins) => {
                setState((prev) => {
                  const nextFocus = prev.focusMinutesTotal + mins;
                  const achEval = evaluateAchievements({
                    achievements: prev.achievements,
                    missions: prev.missions,
                    quests: prev.quests,
                    focusMinutesTotal: nextFocus,
                    nowIso: new Date().toISOString(),
                  });
                  return {
                    ...prev,
                    focusMinutesTotal: nextFocus,
                    achievements: achEval.achievements,
                  };
                });
                celebrateBriefly(`${mins}m focus logged!`);
              }}
            />
          )}

          {route === 'wallet' && (
            <WalletWorkspace
              wallet={state.wallet}
              activeSubTab={walletSubTab}
              onSubTabChange={setWalletSubTab}
              savingsGoalPaise={state.savingsGoalPaise}
              pools={state.pools}
              capHistory={state.capHistory}
              rewardXpLedger={state.rewardXpLedger}
              spendableRewardXp={state.player.spendableRewardXp}
              rewardConfig={state.rewardConfig}
              transactions={state.transactions}
              contacts={state.contacts}
              expectedIncomes={state.expectedIncomes}
              activeDirection={direction}
              unlockedThemes={state.unlockedThemes}
              tokens={tokens}
              onRecordExpense={handleRecordExpense}
              onSavingsTransfer={(dir, rail, amt) => {
                let err: string | null = null;
                setState((prev) => {
                  const res = transferBetweenWalletAndSavings(prev.wallet, dir, rail, amt);
                  if (!res.ok) {
                    err = res.error;
                    return prev;
                  }
                  return { ...prev, wallet: res.balances };
                });
                return err;
              }}
              onAdjustCap={(period: PoolPeriod, newCapPaise: number, reason: string) => {
                setState((prev) => {
                  const revised = applyProspectiveCapChange(
                    prev.pools[period],
                    newCapPaise,
                    reason,
                    new Date().toISOString(),
                    `adj-${Date.now()}`,
                  );
                  return {
                    ...prev,
                    pools: { ...prev.pools, [period]: revised.pool },
                    capHistory: [revised.record, ...prev.capHistory],
                  };
                });
              }}
              onAddContact={(name) =>
                setState((prev) => ({
                  ...prev,
                  contacts: [...prev.contacts, { id: `c-${Date.now()}`, name }],
                }))
              }
              onReceiveIncome={({ amountPaise, contactId, method, description }) =>
                setState((prev) => ({
                  ...prev,
                  wallet: {
                    ...prev.wallet,
                    cashPaise:
                      method === 'cash' ? prev.wallet.cashPaise + amountPaise : prev.wallet.cashPaise,
                    onlinePaise:
                      method === 'online'
                        ? prev.wallet.onlinePaise + amountPaise
                        : prev.wallet.onlinePaise,
                  },
                  transactions: [
                    {
                      id: `tx-inc-${Date.now()}`,
                      kind: 'income',
                      totalAmountPaise: amountPaise,
                      paymentMethod: method,
                      cashDeltaPaise: method === 'cash' ? amountPaise : 0,
                      onlineDeltaPaise: method === 'online' ? amountPaise : 0,
                      savingsDeltaPaise: 0,
                      categoryOrReason: description,
                      contactId,
                      rewardXpDelta: 0,
                      occurredAt: new Date().toISOString(),
                    },
                    ...prev.transactions,
                  ],
                }))
              }
              onReconcileExpected={(expectedId) =>
                setState((prev) => {
                  const target = prev.expectedIncomes.find((i) => i.id === expectedId);
                  if (!target || target.status !== 'pending') return prev;
                  const method = target.expectedPaymentMethod;
                  return {
                    ...prev,
                    wallet: {
                      ...prev.wallet,
                      cashPaise:
                        method === 'cash'
                          ? prev.wallet.cashPaise + target.expectedAmountPaise
                          : prev.wallet.cashPaise,
                      onlinePaise:
                        method === 'online'
                          ? prev.wallet.onlinePaise + target.expectedAmountPaise
                          : prev.wallet.onlinePaise,
                    },
                    expectedIncomes: prev.expectedIncomes.map((i) =>
                      i.id === expectedId ? { ...i, status: 'reconciled' } : i,
                    ),
                  };
                })
              }
              onPreviewTheme={(id) => setDirection(id)}
              onUnlockTheme={handleUnlockTheme}
              budgetSchedule={state.budgetSchedule}
              onAdvancePeriod={(period) => {
                let granted = false;
                setState((prev) => {
                  const key = `${prev.pools[period].lastResetKey}-next-${Date.now()}`;
                  const res = advanceBudgetPoolPeriod(prev.pools, period, key);
                  granted = res.granted;
                  return { ...prev, pools: res.pools };
                });
                return granted;
              }}
              onUpdateBudgetSchedule={(weeklyStartDay, monthlyResetDay) =>
                setState((prev) => ({
                  ...prev,
                  budgetSchedule: { weeklyStartDay, monthlyResetDay },
                }))
              }
              onUpdateSavingsGoal={(goalPaise) =>
                setState((prev) => ({ ...prev, savingsGoalPaise: goalPaise }))
              }
            />
          )}

          {route === 'progress' && (
            <ProgressAndAnalyticsView
              player={state.player}
              missions={state.missions}
              quests={state.quests}
              dailyQuests={state.dailyQuests}
              achievements={state.achievements}
              season={state.season}
              seasonArchives={state.seasonArchives}
              transactions={state.transactions}
              dailyEfficiencyPct={dailyEfficiency.efficiencyPct}
              focusMinutesTotal={state.focusMinutesTotal}
              tokens={tokens}
              onToggleQuestStage={(questId, stageId) =>
                setState((prev) => ({
                  ...prev,
                  quests: prev.quests.map((q) => {
                    if (q.id !== questId || !q.stages) return q;
                    const nextStages = q.stages.map((st) =>
                      st.id === stageId ? { ...st, completed: !st.completed } : st,
                    );
                    const done = nextStages.filter((s) => s.completed).length;
                    return {
                      ...q,
                      stages: nextStages,
                      progressPct: Math.round((done / nextStages.length) * 100),
                    };
                  }),
                }))
              }
              onToggleDailyQuest={(dailyQuestId) =>
                setState((prev) => {
                  const target = prev.dailyQuests.find((d) => d.id === dailyQuestId);
                  if (!target) return prev;
                  const completing = !target.completed;
                  const delta = completing ? target.xpReward : -target.xpReward;
                  return {
                    ...prev,
                    dailyQuests: prev.dailyQuests.map((d) =>
                      d.id === dailyQuestId ? { ...d, completed: completing } : d,
                    ),
                    player: {
                      ...prev.player,
                      lifetimeXp: Math.max(0, prev.player.lifetimeXp + delta),
                    },
                  };
                })
              }
              onUpdateSeasonDuration={(durationType: SeasonConfig['durationType'], days: number) =>
                setState((prev) => ({
                  ...prev,
                  season: { ...prev.season, durationType, durationDays: days },
                }))
              }
              onArchiveAndStartNextSeason={() => {
                setState((prev) => {
                  const summary = archiveCurrentSeason({
                    season: prev.season,
                    missions: prev.missions,
                    quests: prev.quests,
                    dailyPlan: prev.dailyPlan,
                  });
                  const nextNum = prev.seasonArchives.length + 2;
                  const today = new Date().toISOString().slice(0, 10);
                  return {
                    ...prev,
                    seasonArchives: [summary, ...prev.seasonArchives],
                    season: {
                      ...prev.season,
                      id: `season-${Date.now()}`,
                      name: `S0${nextNum} // NEXT CYCLE`,
                      startDate: today,
                      endDate: today,
                    },
                  };
                });
                celebrateBriefly('Season archived! Lifetime XP preserved.');
              }}
            />
          )}

          {route === 'ai_settings' && (
            <div className="space-y-5">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setSettingsSubTab('ai')}
                  className={
                    settingsSubTab === 'ai'
                      ? `${tokens.primaryButtonClass} px-3.5 py-2`
                      : `${tokens.secondaryButtonClass} px-3.5 py-2`
                  }
                >
                  Max AI Hub
                </button>
                <button
                  type="button"
                  onClick={() => setSettingsSubTab('alerts')}
                  className={
                    settingsSubTab === 'alerts'
                      ? `${tokens.primaryButtonClass} px-3.5 py-2`
                      : `${tokens.secondaryButtonClass} px-3.5 py-2`
                  }
                >
                  Alarms &amp; Quiet Hours
                </button>
              </div>

              {settingsSubTab === 'ai' && (
                <HamsterAiHub
                  mood={effectiveMood}
                  quietHours={state.quietHours}
                  tokens={tokens}
                  snapshot={maxSnapshot}
                  conversation={state.aiConversation}
                  pendingSuggestions={pendingSuggestions}
                  activeSession={activeSession}
                  onAppendChatMessage={handleAppendChatMessage}
                  onClearConversation={() =>
                    setState((prev) => ({
                      ...prev,
                      aiConversation: [
                        {
                          id: `msg-clr-${Date.now()}`,
                          role: 'max',
                          text: 'Cleared the slate. What are we focusing on?',
                          providerLabel: 'Max',
                          createdAt: new Date().toISOString(),
                        },
                      ],
                    }))
                  }
                  onAddMemoryNote={(content) =>
                    setState((prev) => ({
                      ...prev,
                      aiMemoryNotes: [
                        {
                          id: `mem-${Date.now()}`,
                          content,
                          source: 'user',
                          createdAt: new Date().toISOString(),
                        },
                        ...prev.aiMemoryNotes,
                      ],
                    }))
                  }
                  onDeleteMemoryNote={(id) =>
                    setState((prev) => ({
                      ...prev,
                      aiMemoryNotes: prev.aiMemoryNotes.filter((n) => n.id !== id),
                    }))
                  }
                  onAddSuggestion={(s) => setPendingSuggestions((prev) => [s, ...prev])}
                  onApproveSuggestion={handleApproveSuggestion}
                  onDismissSuggestion={(id) =>
                    setPendingSuggestions((prev) =>
                      prev.map((item) => (item.id === id ? { ...item, status: 'dismissed' } : item)),
                    )
                  }
                  onSetMood={setHamsterMood}
                  onUpdateUserIdentity={handleUpdateUserIdentity}
                  onOpenAuthModal={() => setAuthModalOpen(true)}
                  onSignOut={() => {
                    void signOutAccount().then((guest) => {
                      setActiveSession(null);
                      setState(guest.workspaceState);
                      setDirection(guest.direction);
                      setPendingSuggestions([]);
                      celebrateBriefly('Signed out safely.');
                    });
                  }}
                />
              )}

              {settingsSubTab === 'alerts' && (
                <NotificationCenterPanel
                  quietHours={state.quietHours}
                  notifications={state.notifications}
                  tokens={tokens}
                  onUpdateQuietHours={(next) => setState((prev) => ({ ...prev, quietHours: next }))}
                  onAddNotification={(n: SystemNotification) =>
                    setState((prev) => ({ ...prev, notifications: [n, ...prev.notifications] }))
                  }
                />
              )}
            </div>
          )}
        </main>
      </div>

      {/* Mobile Floating Animated Hamster AI Persona */}
      <div className="md:hidden">
        <HamsterCompanionDock
          variant="floating"
          mood={effectiveMood}
          contextProp={contextProp}
          quietHours={state.quietHours}
          statusLine={hamsterStatus || undefined}
          tokens={tokens}
          snapshot={maxSnapshot}
          conversation={state.aiConversation}
          pendingSuggestions={pendingSuggestions}
          onAppendChatMessage={handleAppendChatMessage}
          onAddSuggestion={(s) => setPendingSuggestions((prev) => [s, ...prev])}
          onApproveSuggestion={handleApproveSuggestion}
          onDismissSuggestion={(id) =>
            setPendingSuggestions((prev) =>
              prev.map((item) => (item.id === id ? { ...item, status: 'dismissed' } : item)),
            )
          }
          onSetMood={setHamsterMood}
          onUpdateUserIdentity={handleUpdateUserIdentity}
          onLaunchFocus={(missionId) => {
            setFocusTargetMissionId(missionId);
            setRoute('focus');
            setHamsterMood('focus');
          }}
        />
      </div>

      {/* Personalize Profile & Info Modal */}
      {profileModalOpen && (
        <PersonalProfileModal
          tokens={tokens}
          initialCallsign={state.player.callsign}
          initialIdentity={state.userIdentity}
          initialCashPaise={state.wallet.cashPaise}
          initialOnlinePaise={state.wallet.onlinePaise}
          initialSavingsPaise={state.wallet.savingsLockerPaise}
          initialSavingsGoalPaise={state.savingsGoalPaise}
          initialDailyCapPaise={state.pools.daily.capPaise}
          initialWeeklyCapPaise={state.pools.weekly.capPaise}
          initialMonthlyCapPaise={state.pools.monthly.capPaise}
          initialContactName={state.contacts[0]?.name ?? 'Dad'}
          onClose={() => setProfileModalOpen(false)}
          onApply={(form: PersonalProfileFormData) => {
            setState((prev) => {
              const cashPaise = toPaiseOrZero(form.cashRupees);
              const onlinePaise = toPaiseOrZero(form.onlineRupees);
              const savingsLockerPaise = toPaiseOrZero(form.savingsRupees);
              const savingsGoalPaise = toPaiseOrZero(form.savingsGoalRupees);
              const dailyCap = toPaiseOrZero(form.dailyCapRupees);
              const weeklyCap = toPaiseOrZero(form.weeklyCapRupees);
              const monthlyCap = toPaiseOrZero(form.monthlyCapRupees);

              const memoryNotes = form.personalMemoryNote
                ? [
                    {
                      id: `mem-setup-${Date.now()}`,
                      content: form.personalMemoryNote,
                      source: 'user' as const,
                      createdAt: new Date().toISOString(),
                    },
                    ...prev.aiMemoryNotes,
                  ]
                : prev.aiMemoryNotes;

              const updatedContacts = prev.contacts.map((c, idx) =>
                idx === 0 ? { ...c, name: form.primaryContactName } : c,
              );

              return {
                ...prev,
                isDemoData: false,
                player: {
                  ...prev.player,
                  callsign: form.callsign,
                },
                wallet: {
                  cashPaise,
                  onlinePaise,
                  savingsLockerPaise,
                },
                savingsGoalPaise,
                pools: {
                  daily: {
                    ...prev.pools.daily,
                    capPaise: dailyCap,
                  },
                  weekly: {
                    ...prev.pools.weekly,
                    capPaise: weeklyCap,
                  },
                  monthly: {
                    ...prev.pools.monthly,
                    capPaise: monthlyCap,
                  },
                },
                contacts: updatedContacts,
                userIdentity: {
                  ...prev.userIdentity,
                  fullName: form.callsign,
                  age: form.age ?? prev.userIdentity.age,
                  height: form.height ?? prev.userIdentity.height,
                  weight: form.weight ?? prev.userIdentity.weight,
                  occupation: form.occupation ?? prev.userIdentity.occupation,
                  appearanceNotes: form.appearanceNotes ?? prev.userIdentity.appearanceNotes,
                  lastUpdatedAt: new Date().toISOString(),
                },
                aiMemoryNotes: memoryNotes,
              };
            });
            celebrateBriefly(`Profile saved for ${form.callsign}!`);
          }}
        />
      )}

      {/* Email Sign-In & Account Dialog */}
      {authModalOpen && (
        <EmailAuthModal
          tokens={tokens}
          activeSession={activeSession}
          guestWorkspace={state}
          onClose={() => setAuthModalOpen(false)}
          onOpenProfile={() => setProfileModalOpen(true)}
          onAuthSuccess={({ session, workspaceState, direction: nextDir, notice }) => {
            setActiveSession(session);
            setState(workspaceState);
            setDirection(nextDir);
            setPendingSuggestions([]);
            celebrateBriefly(notice);
          }}
          onSignedOut={(guest) => {
            setActiveSession(null);
            setState(guest.workspaceState);
            setDirection(guest.direction);
            setPendingSuggestions([]);
            celebrateBriefly('Signed out cleanly.');
          }}
        />
      )}

      {/* Mobile Quick Capture Modal */}
      {mobileCaptureOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center p-4 md:hidden">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!mobileCaptureText.trim()) return;
              handleCaptureTitle(mobileCaptureText.trim());
              setMobileCaptureText('');
              setMobileCaptureOpen(false);
            }}
            className={`${tokens.cardElevatedClass} w-full max-w-md p-4 space-y-3`}
          >
            <div className="font-mono text-xs uppercase font-semibold">Quick Capture → Inbox</div>
            <input
              type="text"
              autoFocus
              value={mobileCaptureText}
              onChange={(e) => setMobileCaptureText(e.target.value)}
              placeholder="Mission title..."
              className={`${tokens.inputClass} w-full px-3 py-2.5 text-sm`}
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setMobileCaptureOpen(false)}
                className={`${tokens.secondaryButtonClass} px-3 py-1.5`}
              >
                Cancel
              </button>
              <button type="submit" className={`${tokens.primaryButtonClass} px-4 py-1.5`}>
                Save to Inbox
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Mobile Thumb-Zone Bottom Bar */}
      <nav
        className={`${tokens.topBarClass} md:hidden fixed bottom-0 inset-x-0 z-40 border-t px-2 py-1.5 flex items-center justify-around`}
      >
        <button
          type="button"
          onClick={() => setRoute('dashboard')}
          className="flex flex-col items-center gap-0.5 text-[10px] font-mono px-2 py-1"
        >
          <LayoutDashboard className="w-4 h-4" />
          Today
        </button>
        <button
          type="button"
          onClick={() => setRoute('missions')}
          className="flex flex-col items-center gap-0.5 text-[10px] font-mono px-2 py-1"
        >
          <CheckSquare className="w-4 h-4" />
          Missions
        </button>
        <button
          type="button"
          onClick={() => setMobileCaptureOpen(true)}
          aria-label="Quick Capture"
          className={`${tokens.primaryButtonClass} -mt-4 px-3.5 py-2.5 rounded-full flex items-center gap-1`}
        >
          <Plus className="w-4 h-4" />
          <span className="text-[10px]">Add</span>
        </button>
        <button
          type="button"
          onClick={() => setRoute('wallet')}
          className="flex flex-col items-center gap-0.5 text-[10px] font-mono px-2 py-1"
        >
          <Wallet className="w-4 h-4" />
          Wallet
        </button>
        <button
          type="button"
          onClick={() => setRoute('ai_settings')}
          className="flex flex-col items-center gap-0.5 text-[10px] font-mono px-2 py-1"
        >
          <Bot className="w-4 h-4" />
          Max AI
        </button>
      </nav>
    </div>
  );
}

export default App;
