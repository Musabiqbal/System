import { useEffect, useState, type FormEvent, type MouseEvent } from 'react';
import {
  Activity,
  Brain,
  Check,
  Cloud,
  Cpu,
  Flame,
  Mic,
  MicOff,
  Plus,
  Send,
  Sparkles,
  Trash2,
  UserCheck,
  Volume2,
  VolumeX,
  Wand2,
} from 'lucide-react';
import {
  MISSION_TASK_TYPES,
  type AiChatMessage,
  type AiSuggestion,
  type MissionTaskType,
  type QuietHoursConfig,
  type UserIdentityDossier,
} from '../../domain';
import type { DirectionTokens } from '../../design-system/directions';
import { isSupabaseConfigured } from '../../db/supabaseClient';
import type { ActiveAccountSession } from '../../db/storageRepository';
import {
  askMaxGrounded,
  buildWorkspaceCleanupSuggestion,
  detectLocalOllamaStatus,
  generateDailyBriefing,
  generateRealityCheck,
  getActiveProviderBadge,
  loadAiProviderConfig,
  saveAiProviderConfig,
  suggestBudgetInsight,
  suggestMissionBreakdown,
  suggestMissionClassification,
  suggestRealisticDailyPlan,
  testActiveAiConnection,
  type AiProviderConfig,
  type AiProviderType,
  type MaxSystemSnapshot,
} from '../../services/aiAssistantService';
import { extractIdentityWithActiveAi } from '../../services/userIdentityExtractor';
import {
  EDGE_NEURAL_VOICES,
  isVoiceInputSupported,
  listRankedBrowserVoices,
  loadVoiceConfig,
  saveVoiceConfig,
  speakAsMax,
  startVoiceInput,
  stopMaxSpeaking,
  type VoiceConfig,
  type VoiceEngineMode,
} from '../../services/voiceService';
import {
  HamsterMascotSvg,
  type HamsterActivity,
  type HamsterMood,
} from './HamsterMascotSvg';

interface HamsterAiHubProps {
  mood: HamsterMood;
  quietHours: QuietHoursConfig;
  tokens: DirectionTokens;
  snapshot: MaxSystemSnapshot;
  conversation: AiChatMessage[];
  pendingSuggestions: AiSuggestion[];
  activeSession: ActiveAccountSession | null;
  onAppendChatMessage: (msg: AiChatMessage) => void;
  onClearConversation: () => void;
  onAddMemoryNote: (content: string) => void;
  onDeleteMemoryNote: (id: string) => void;
  onAddSuggestion: (s: AiSuggestion) => void;
  onApproveSuggestion: (s: AiSuggestion) => void;
  onDismissSuggestion: (id: string) => void;
  onSetMood: (m: HamsterMood) => void;
  onUpdateUserIdentity: (next: UserIdentityDossier, capturedFields: string[]) => void;
  onOpenAuthModal: () => void;
  onSignOut: () => void;
}

export function HamsterAiHub({
  mood,
  quietHours,
  tokens,
  snapshot,
  conversation,
  pendingSuggestions,
  activeSession,
  onAppendChatMessage,
  onClearConversation,
  onAddMemoryNote,
  onDeleteMemoryNote,
  onAddSuggestion,
  onApproveSuggestion,
  onDismissSuggestion,
  onSetMood,
  onUpdateUserIdentity,
  onOpenAuthModal,
  onSignOut,
}: HamsterAiHubProps) {
  const [prompt, setPrompt] = useState('');
  const [busy, setBusy] = useState(false);
  const [capturedNotice, setCapturedNotice] = useState<string | null>(null);
  const [aiConfig, setAiConfig] = useState<AiProviderConfig>(loadAiProviderConfig);
  const [voiceConfig, setVoiceConfig] = useState<VoiceConfig>(loadVoiceConfig);
  const [browserVoices, setBrowserVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [testStatus, setTestStatus] = useState<string | null>(null);
  const [memoryInput, setMemoryInput] = useState('');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [heroActivity, setHeroActivity] = useState<HamsterActivity>('auto');
  const [lookOffset, setLookOffset] = useState<{ x: number; y: number } | undefined>(undefined);
  const [petCount, setPetCount] = useState(0);
  const [proposalDrafts, setProposalDrafts] = useState<
    Record<string, { scheduledDate?: string; scheduledTime?: string; taskType?: MissionTaskType }>
  >({});
  const [heroQuip, setHeroQuip] = useState<string | null>(null);
  const [ollamaInfo, setOllamaInfo] = useState<{
    online: boolean;
    models: string[];
    hasRecommended: boolean;
  } | null>(null);

  useEffect(() => {
    void detectLocalOllamaStatus().then((info) => setOllamaInfo(info));

    const refreshVoices = () => setBrowserVoices(listRankedBrowserVoices());
    refreshVoices();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.onvoiceschanged = refreshVoices;
    }
  }, []);

  const inboxMissions = snapshot.missions.filter((m) => m.status === 'Inbox');
  const activeMissions = snapshot.missions.filter(
    (m) => m.status === 'Planned' || m.status === 'In Progress',
  );
  const activePending = pendingSuggestions.filter((s) => s.status === 'pending');

  const speakReply = (text: string, forceSpeak = false) => {
    if (!voiceConfig.enabled && !forceSpeak) return;
    void speakAsMax(text, {
      quietHours,
      forceSpeak,
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
    });
  };

  const runBatchTriage = async () => {
    if (inboxMissions.length === 0) return;
    setBusy(true);
    onSetMood('thinking');
    for (const m of inboxMissions.slice(0, 3)) {
      const res = await suggestMissionClassification(m);
      onAddSuggestion(res.suggestion);
    }
    setBusy(false);
    onSetMood('idle');
  };

  const runMissionBreakdown = async () => {
    const target = activeMissions[0];
    if (!target) return;
    setBusy(true);
    onSetMood('thinking');
    const res = await suggestMissionBreakdown(target);
    onAddSuggestion(res.suggestion);
    setBusy(false);
    onSetMood('idle');
  };

  const runBudgetCoach = async () => {
    setBusy(true);
    onSetMood('thinking');
    const res = await suggestBudgetInsight({
      wallet: snapshot.wallet,
      pools: snapshot.pools,
      expectedIncomes: snapshot.expectedIncomes,
    });
    onAddSuggestion(res.suggestion);
    setBusy(false);
    onSetMood('idle');
  };

  const runDailyPlanner = async () => {
    setBusy(true);
    onSetMood('thinking');
    const res = await suggestRealisticDailyPlan(snapshot.missions);
    onAddSuggestion(res.suggestion);
    setBusy(false);
    onSetMood('idle');
  };

  const runWorkspaceCleanup = async () => {
    setBusy(true);
    onSetMood('thinking');
    const res = await buildWorkspaceCleanupSuggestion(snapshot);
    onAppendChatMessage({
      id: `msg-org-${Date.now()}`,
      role: 'max',
      text: res.reply,
      providerLabel: res.providerLabel,
      createdAt: new Date().toISOString(),
    });
    if (res.suggestion) {
      onAddSuggestion(res.suggestion);
    }
    setBusy(false);
    onSetMood('idle');
    speakReply(res.reply);
  };

  const runDailyBriefing = async () => {
    setBusy(true);
    onSetMood('thinking');
    const res = await generateDailyBriefing(snapshot);
    onAppendChatMessage({
      id: `msg-brief-${Date.now()}`,
      role: 'max',
      text: res.text,
      providerLabel: res.providerLabel,
      createdAt: new Date().toISOString(),
    });
    setBusy(false);
    onSetMood('idle');
    speakReply(res.text);
  };

  const runRealityCheck = async () => {
    setBusy(true);
    onSetMood('skeptical');
    setHeroActivity('audit_clipboard');
    const res = await generateRealityCheck(snapshot);
    onAppendChatMessage({
      id: `msg-roast-${Date.now()}`,
      role: 'max',
      text: res.text,
      providerLabel: res.providerLabel,
      createdAt: new Date().toISOString(),
    });
    setBusy(false);
    speakReply(res.text);
  };

  const handleStageMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    setLookOffset({
      x: ((e.clientX - rect.left) / rect.width - 0.5) * 2,
      y: ((e.clientY - rect.top) / rect.height - 0.5) * 2,
    });
  };

  const handlePetHero = () => {
    const lines = [
      'Telemetry calibration verified. Back to work.',
      'Wheel sprint engaged — generating mental momentum.',
      'Appreciate the nod. Still checking your daily pool.',
      'Cheeks full, priorities clear.',
    ];
    setPetCount((n) => n + 1);
    setHeroQuip(lines[petCount % lines.length]);
    setHeroActivity((curr) => (curr === 'wheel_sprint' ? 'celebrate_cheer' : 'wheel_sprint'));
    window.setTimeout(() => {
      setHeroQuip(null);
      setHeroActivity('auto');
    }, 3400);
  };

  const submitChatPrompt = async (raw: string) => {
    const q = raw.trim();
    if (!q) return;
    setPrompt('');
    onAppendChatMessage({
      id: `msg-u-${Date.now()}`,
      role: 'user',
      text: q,
      createdAt: new Date().toISOString(),
    });
    setBusy(true);
    onSetMood('thinking');
    let activeIdentity = snapshot.userIdentity;
    try {
      const extracted = await extractIdentityWithActiveAi(q, snapshot.userIdentity);
      if (extracted.capturedFields.length > 0) {
        activeIdentity = extracted.nextIdentity;
        onUpdateUserIdentity(extracted.nextIdentity, extracted.capturedFields);
        setCapturedNotice(`Updated "Who You Are": ${extracted.capturedFields.join(', ')}`);
      }
    } catch {
      // keep existing dossier if extraction throws
    }
    const res = await askMaxGrounded(q, { ...snapshot, userIdentity: activeIdentity });
    onAppendChatMessage({
      id: `msg-m-${Date.now()}`,
      role: 'max',
      text: res.reply,
      providerLabel: res.providerLabel,
      createdAt: new Date().toISOString(),
    });
    if (res.proposedSuggestion) {
      onAddSuggestion(res.proposedSuggestion);
    }
    setBusy(false);
    onSetMood(res.callOutBadDecision ? 'skeptical' : 'idle');
    speakReply(res.reply);
  };

  const handleChat = (e: FormEvent) => {
    e.preventDefault();
    void submitChatPrompt(prompt);
  };

  const handleMic = () => {
    if (isListening) return;
    setIsListening(true);
    startVoiceInput({
      onTranscript: (text) => {
        void submitChatPrompt(text);
      },
      onEnd: () => setIsListening(false),
    });
  };

  const handleSaveAndTestAi = async (e: FormEvent) => {
    e.preventDefault();
    saveAiProviderConfig(aiConfig);
    setBusy(true);
    onSetMood('thinking');
    const result = await testActiveAiConnection(aiConfig);
    setTestStatus(
      `${result.ok ? '✓' : '⚠'} ${result.providerLabel} (${result.latencyMs}ms): ${result.detail}`,
    );
    setBusy(false);
    onSetMood(result.ok ? 'celebrating' : 'skeptical');
  };

  const updateVoice = (patch: Partial<VoiceConfig>) => {
    setVoiceConfig((prev) => {
      const next = { ...prev, ...patch };
      saveVoiceConfig(next);
      return next;
    });
  };

  return (
    <div className="space-y-6">
      {/* Hero Header — Interactive Max Command Studio */}
      <div
        onMouseMove={handleStageMouseMove}
        onMouseLeave={() => setLookOffset(undefined)}
        className={`${tokens.cardElevatedClass} p-5 space-y-4`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={handlePetHero}
              title="Click Max to trigger wheel sprint / celebration!"
              className={`${tokens.mutedPanelClass} relative p-2.5 rounded-2xl cursor-pointer shrink-0`}
            >
              <HamsterMascotSvg
                mood={busy ? 'thinking' : mood}
                contextProp="ai"
                activity={heroActivity}
                isSpeaking={isSpeaking}
                lookOffset={lookOffset}
                size={104}
                accentHex={tokens.chartStrokePrimary}
              />
              {petCount > 0 && (
                <span
                  key={petCount}
                  className={`pointer-events-none absolute -top-2 right-1 font-mono text-xs font-bold animate-pop-rise ${tokens.accentOrange}`}
                >
                  ✦ +1
                </span>
              )}
            </button>

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-xl font-bold">MAX // Systems Manager</h2>
                <span className={`${tokens.badgeClass} ${tokens.tagCyanClass}`}>
                  {getActiveProviderBadge()}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (isSpeaking) {
                      stopMaxSpeaking();
                      setIsSpeaking(false);
                    } else {
                      updateVoice({ enabled: !voiceConfig.enabled });
                    }
                  }}
                  className={`${tokens.secondaryButtonClass} px-2.5 py-0.5 flex items-center gap-1`}
                >
                  {voiceConfig.enabled ? (
                    <Volume2 className="w-3.5 h-3.5" />
                  ) : (
                    <VolumeX className="w-3.5 h-3.5" />
                  )}
                  {voiceConfig.enabled ? 'Voice On' : 'Muted'}
                </button>
              </div>
              <p className={`text-sm ${tokens.textSecondary}`}>
                {heroQuip
                  ? `Max: "${heroQuip}"`
                  : 'Calm, grounded, slightly perfectionist, and not shy about calling out messy plans. Move your cursor or pick an action below to watch Max work.'}
              </p>

              {/* Choreography Action Stage Buttons */}
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className={`font-mono text-[10px] uppercase mr-1 ${tokens.textMuted}`}>
                  Stage:
                </span>
                {(
                  [
                    ['auto', 'Auto'],
                    ['wheel_sprint', 'Wheel Sprint'],
                    ['code_desk', 'Code Terminal'],
                    ['espresso_sip', 'Espresso'],
                    ['audit_clipboard', 'Audit Scan'],
                    ['focus_zen', 'Flow State'],
                    ['celebrate_cheer', 'Cheer Flip'],
                  ] as [HamsterActivity, string][]
                ).map(([act, label]) => (
                  <button
                    key={act}
                    type="button"
                    onClick={() => setHeroActivity(act)}
                    className={`px-2.5 py-0.5 rounded-full font-mono text-[11px] transition ${
                      heroActivity === act
                        ? tokens.primaryButtonClass
                        : `${tokens.mutedPanelClass} opacity-80 hover:opacity-100`
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void runDailyBriefing()}
              className={`${tokens.primaryButtonClass} px-3.5 py-2 flex items-center gap-1.5 disabled:opacity-50`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              Daily Briefing
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void runRealityCheck()}
              className={`${tokens.secondaryButtonClass} px-3.5 py-2 flex items-center gap-1.5 disabled:opacity-50`}
            >
              <Flame className={`w-3.5 h-3.5 ${tokens.accentOrange}`} />
              Reality Check
            </button>
            <button
              type="button"
              disabled={busy || inboxMissions.length === 0}
              onClick={() => void runBatchTriage()}
              className={`${tokens.secondaryButtonClass} px-3.5 py-2 flex items-center gap-1.5 disabled:opacity-50`}
            >
              <Wand2 className="w-3.5 h-3.5" />
              Classify Inbox ({inboxMissions.length})
            </button>
            <button
              type="button"
              disabled={busy || activeMissions.length === 0}
              onClick={() => void runMissionBreakdown()}
              className={`${tokens.secondaryButtonClass} px-3.5 py-2 disabled:opacity-50`}
            >
              Break Down Task
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void runDailyPlanner()}
              className={`${tokens.secondaryButtonClass} px-3.5 py-2 disabled:opacity-50`}
            >
              Plan Today
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void runBudgetCoach()}
              className={`${tokens.secondaryButtonClass} px-3.5 py-2 disabled:opacity-50`}
            >
              Budget Check
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void runWorkspaceCleanup()}
              className={`${tokens.secondaryButtonClass} px-3.5 py-2 flex items-center gap-1.5 disabled:opacity-50`}
            >
              <Wand2 className={`w-3.5 h-3.5 ${tokens.accentCyan}`} />
              Clean My Mess
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Persistent Chat Column + Memory */}
        <div className="lg:col-span-3 space-y-5">
          <div className={`${tokens.cardClass} p-5 flex flex-col justify-between gap-4 min-h-[380px]`}>
            <div className="flex items-center justify-between border-b border-current/10 pb-2">
              <span className="font-mono text-xs uppercase opacity-70">
                Conversation History ({conversation.length} turns · persisted)
              </span>
              <button
                type="button"
                onClick={onClearConversation}
                className={`font-mono text-xs ${tokens.textMuted} hover:underline`}
              >
                Clear Chat
              </button>
            </div>

            <div className="space-y-3 overflow-y-auto max-h-96 pr-1">
              {conversation.map((m) => (
                <div
                  key={m.id}
                  className={`p-3 rounded-xl text-sm ${
                    m.role === 'user'
                      ? `${tokens.mutedPanelClass} ml-10`
                      : 'border border-current/15 mr-6'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-mono text-[10px] uppercase opacity-60">
                      {m.role === 'user' ? snapshot.player.callsign : m.providerLabel || 'MAX'}
                    </span>
                    {m.role === 'max' && (
                      <button
                        type="button"
                        onClick={() => speakReply(m.text, true)}
                        aria-label="Speak message aloud"
                        className={`opacity-65 hover:opacity-100 ${tokens.accentBlue}`}
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <p className="leading-relaxed">{m.text}</p>
                </div>
              ))}
            </div>

            <form onSubmit={handleChat} className="flex gap-2">
              <input
                type="text"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder='Tell Max to create a timed task, "Clean my mess", or "Remember exams start Dec 15"'
                className={`${tokens.inputClass} flex-1 px-3.5 py-2.5 text-sm`}
              />
              {isVoiceInputSupported() && (
                <button
                  type="button"
                  onClick={handleMic}
                  aria-label="Talk to Max via microphone"
                  className={`${tokens.secondaryButtonClass} px-3 py-2.5 ${
                    isListening ? 'ring-2 ring-orange-500' : ''
                  }`}
                >
                  {isListening ? (
                    <MicOff className="w-4 h-4 text-orange-500" />
                  ) : (
                    <Mic className="w-4 h-4" />
                  )}
                </button>
              )}
              <button
                type="submit"
                disabled={busy}
                className={`${tokens.primaryButtonClass} px-4 py-2.5 flex items-center gap-1.5`}
              >
                <Send className="w-4 h-4" />
                Ask
              </button>
            </form>
          </div>

          {/* Long-Term Context Memory Notes */}
          <div className={`${tokens.cardClass} p-5 space-y-3`}>
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-sm flex items-center gap-2">
                <Brain className={`w-4 h-4 ${tokens.accentCyan}`} />
                Max&apos;s Long-Term Memory ({snapshot.aiMemoryNotes.length})
              </h3>
              <span className={`font-mono text-[11px] ${tokens.textMuted}`}>
                Injected into every AI turn
              </span>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!memoryInput.trim()) return;
                onAddMemoryNote(memoryInput.trim());
                setMemoryInput('');
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={memoryInput}
                onChange={(e) => setMemoryInput(e.target.value)}
                placeholder="Add a durable context fact (schedule, goal, constraint)..."
                className={`${tokens.inputClass} flex-1 px-3 py-1.5 text-xs`}
              />
              <button
                type="submit"
                className={`${tokens.secondaryButtonClass} px-3 py-1.5 flex items-center gap-1`}
              >
                <Plus className="w-3.5 h-3.5" />
                Save Fact
              </button>
            </form>

            <div className="space-y-1.5">
              {snapshot.aiMemoryNotes.map((note) => (
                <div
                  key={note.id}
                  className={`${tokens.mutedPanelClass} px-3 py-2 flex items-center justify-between gap-2 text-xs`}
                >
                  <span>{note.content}</span>
                  <button
                    type="button"
                    onClick={() => onDeleteMemoryNote(note.id)}
                    aria-label="Delete memory note"
                    className={`opacity-60 hover:opacity-100 ${tokens.accentRed}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Who You Are — Auto-Collected Dossier */}
          <div className={`${tokens.cardClass} p-5 space-y-3`}>
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h3 className="font-display font-bold text-sm flex items-center gap-2">
                <UserCheck className={`w-4 h-4 ${tokens.accentCyan}`} />
                Who You Are (Auto-Collected by Max)
              </h3>
              <span className={`font-mono text-[11px] ${tokens.textMuted}`}>
                Learns automatically from chat
              </span>
            </div>

            {capturedNotice && (
              <div className={`${tokens.mutedPanelClass} px-3 py-1.5 text-xs ${tokens.accentCyan}`}>
                ✓ {capturedNotice}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              {(
                [
                  ['Name', 'fullName', 'Not shared yet'],
                  ['Age', 'age', 'Not shared yet'],
                  ['Height', 'height', 'Not shared yet'],
                  ['Weight', 'weight', 'Not shared yet'],
                  ['Occupation', 'occupation', 'Not shared yet'],
                  ['Appearance / Looks', 'appearanceNotes', 'Not shared yet'],
                ] as const
              ).map(([label, key, fallback]) => (
                <div key={key} className={`${tokens.mutedPanelClass} p-2.5 flex items-center justify-between gap-2`}>
                  <div className="min-w-0">
                    <div className={`font-mono text-[10px] uppercase ${tokens.textMuted}`}>{label}</div>
                    <input
                      type="text"
                      value={snapshot.userIdentity[key] ?? ''}
                      placeholder={fallback}
                      aria-label={label}
                      onChange={(e) =>
                        onUpdateUserIdentity(
                          {
                            ...snapshot.userIdentity,
                            [key]: e.target.value || undefined,
                            lastUpdatedAt: new Date().toISOString(),
                          },
                          [label.toLowerCase()],
                        )
                      }
                      className="w-full bg-transparent text-xs font-medium outline-none mt-0.5"
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Character Traits */}
            <div className="space-y-1.5">
              <div className={`font-mono text-[10px] uppercase ${tokens.textMuted}`}>
                Character &amp; Personality Traits ({snapshot.userIdentity.characterTraits.length})
              </div>
              {snapshot.userIdentity.characterTraits.length === 0 ? (
                <p className={`text-xs ${tokens.textMuted}`}>
                  Share how you describe yourself in chat (e.g. &quot;I&apos;m disciplined and introverted&quot;).
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {snapshot.userIdentity.characterTraits.map((trait) => (
                    <span
                      key={trait}
                      className={`${tokens.badgeClass} flex items-center gap-1 text-[11px]`}
                    >
                      {trait}
                      <button
                        type="button"
                        aria-label={`Remove trait ${trait}`}
                        onClick={() =>
                          onUpdateUserIdentity(
                            {
                              ...snapshot.userIdentity,
                              characterTraits: snapshot.userIdentity.characterTraits.filter(
                                (t) => t !== trait,
                              ),
                              lastUpdatedAt: new Date().toISOString(),
                            },
                            [],
                          )
                        }
                        className="opacity-60 hover:opacity-100"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Close Connections */}
            <div className="space-y-1.5">
              <div className={`font-mono text-[10px] uppercase ${tokens.textMuted}`}>
                Close Connections ({snapshot.userIdentity.closeConnections.length})
              </div>
              {snapshot.userIdentity.closeConnections.length === 0 ? (
                <p className={`text-xs ${tokens.textMuted}`}>
                  Mention people close to you in chat (e.g. &quot;My best friend Sam works with me&quot;).
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {snapshot.userIdentity.closeConnections.map((conn) => (
                    <span
                      key={`${conn.name}-${conn.relation}`}
                      className={`${tokens.badgeClass} flex items-center gap-1.5 text-[11px]`}
                    >
                      <span className="font-semibold">{conn.name}</span>
                      <span className={tokens.textMuted}>({conn.relation})</span>
                      <button
                        type="button"
                        aria-label={`Remove connection ${conn.name}`}
                        onClick={() =>
                          onUpdateUserIdentity(
                            {
                              ...snapshot.userIdentity,
                              closeConnections: snapshot.userIdentity.closeConnections.filter(
                                (c) => !(c.name === conn.name && c.relation === conn.relation),
                              ),
                              lastUpdatedAt: new Date().toISOString(),
                            },
                            [],
                          )
                        }
                        className="opacity-60 hover:opacity-100"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Goals & Interests */}
            <div className="space-y-1.5">
              <div className={`font-mono text-[10px] uppercase ${tokens.textMuted}`}>
                Goals &amp; Interests ({snapshot.userIdentity.interestsAndGoals.length})
              </div>
              {snapshot.userIdentity.interestsAndGoals.length === 0 ? (
                <p className={`text-xs ${tokens.textMuted}`}>
                  Talk about your ambitions or hobbies in chat so Max keeps them in mind.
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {snapshot.userIdentity.interestsAndGoals.map((goal) => (
                    <span
                      key={goal}
                      className={`${tokens.badgeClass} flex items-center gap-1 text-[11px]`}
                    >
                      {goal}
                      <button
                        type="button"
                        aria-label={`Remove goal ${goal}`}
                        onClick={() =>
                          onUpdateUserIdentity(
                            {
                              ...snapshot.userIdentity,
                              interestsAndGoals: snapshot.userIdentity.interestsAndGoals.filter(
                                (g) => g !== goal,
                              ),
                              lastUpdatedAt: new Date().toISOString(),
                            },
                            [],
                          )
                        }
                        className="opacity-60 hover:opacity-100"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {snapshot.userIdentity.extraFacts.length > 0 && (
              <div className="space-y-1.5">
                <div className={`font-mono text-[10px] uppercase ${tokens.textMuted}`}>
                  Location &amp; Habits ({snapshot.userIdentity.extraFacts.length})
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {snapshot.userIdentity.extraFacts.map((fact) => (
                    <span
                      key={fact}
                      className={`${tokens.badgeClass} flex items-center gap-1 text-[11px]`}
                    >
                      {fact}
                      <button
                        type="button"
                        aria-label={`Remove habit ${fact}`}
                        onClick={() =>
                          onUpdateUserIdentity(
                            {
                              ...snapshot.userIdentity,
                              extraFacts: snapshot.userIdentity.extraFacts.filter((f) => f !== fact),
                              lastUpdatedAt: new Date().toISOString(),
                            },
                            [],
                          )
                        }
                        className="opacity-60 hover:opacity-100"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Approvals + AI Provider + Natural Voice + Cloud Sync */}
        <div className="lg:col-span-2 space-y-5">
          {/* Pending Approvals */}
          <div className={`${tokens.cardClass} p-5 space-y-3`}>
            <h3 className="font-display font-bold text-base flex items-center gap-2">
              <Sparkles className={`w-4 h-4 ${tokens.accentOrange}`} />
              Pending Approvals ({activePending.length})
            </h3>

            {activePending.length === 0 ? (
              <p className={`text-xs ${tokens.textMuted}`}>
                No pending proposals. Max never changes tasks, memory, or budgets without your nod.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                {activePending.map((s) => {
                  const p = (s.payload ?? {}) as {
                    createTitle?: string;
                    scheduledDate?: string;
                    scheduledTime?: string;
                    taskType?: MissionTaskType;
                  };
                  const draft = proposalDrafts[s.id] ?? {};
                  const canTuneTask = s.kind === 'classification' && Boolean(p.createTitle);
                  return (
                    <div key={s.id} className={`${tokens.mutedPanelClass} p-3 space-y-1.5`}>
                      <div className="font-display font-semibold text-sm">{s.title}</div>
                      <div className={`font-mono text-xs ${tokens.accentCyan}`}>{s.summary}</div>
                      <p className={`text-xs ${tokens.textSecondary}`}>{s.rationale}</p>
                      {canTuneTask && (
                        <div className="grid grid-cols-3 gap-1.5 pt-1 text-[11px] font-mono">
                          <select
                            value={draft.taskType ?? p.taskType ?? 'main_story'}
                            onChange={(e) =>
                              setProposalDrafts((prev) => ({
                                ...prev,
                                [s.id]: {
                                  ...prev[s.id],
                                  taskType: e.target.value as MissionTaskType,
                                },
                              }))
                            }
                            aria-label="Task type"
                            className={`${tokens.inputClass} px-1.5 py-1 text-[11px]`}
                          >
                            {MISSION_TASK_TYPES.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.emoji} {t.shortLabel}
                              </option>
                            ))}
                          </select>
                          <input
                            type="date"
                            value={draft.scheduledDate ?? p.scheduledDate ?? ''}
                            onChange={(e) =>
                              setProposalDrafts((prev) => ({
                                ...prev,
                                [s.id]: { ...prev[s.id], scheduledDate: e.target.value },
                              }))
                            }
                            aria-label="Scheduled date"
                            className={`${tokens.inputClass} px-1.5 py-1 text-[11px]`}
                          />
                          <input
                            type="time"
                            value={draft.scheduledTime ?? p.scheduledTime ?? ''}
                            onChange={(e) =>
                              setProposalDrafts((prev) => ({
                                ...prev,
                                [s.id]: { ...prev[s.id], scheduledTime: e.target.value },
                              }))
                            }
                            aria-label="Alarm time"
                            className={`${tokens.inputClass} px-1.5 py-1 text-[11px]`}
                          />
                        </div>
                      )}
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            if (canTuneTask) {
                              const nextTime = draft.scheduledTime ?? p.scheduledTime;
                              const nextDate = draft.scheduledDate ?? p.scheduledDate;
                              const nextType = draft.taskType ?? p.taskType;
                              onApproveSuggestion({
                                ...s,
                                payload: {
                                  ...p,
                                  scheduledDate: nextDate,
                                  scheduledTime: nextTime || undefined,
                                  taskType: nextType,
                                  reminderEnabled: Boolean(nextTime),
                                  status: nextTime || nextType === 'main_story' ? 'Planned' : 'Inbox',
                                },
                              });
                            } else {
                              onApproveSuggestion(s);
                            }
                          }}
                          className={`${tokens.primaryButtonClass} px-3 py-1 flex items-center gap-1`}
                        >
                          <Check className="w-3.5 h-3.5" />
                          Approve &amp; Apply
                        </button>
                        <button
                          type="button"
                          onClick={() => onDismissSuggestion(s.id)}
                          className={`font-mono text-xs ${tokens.textMuted} hover:underline`}
                        >
                          Dismiss
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Natural Human Voice Selector */}
          <div className={`${tokens.cardClass} p-5 space-y-3`}>
            <div className="flex items-center justify-between">
              <span className="font-display font-bold text-sm flex items-center gap-2">
                <Volume2 className={`w-4 h-4 ${tokens.accentOrange}`} />
                Max&apos;s Voice (Natural Neural)
              </span>
              <button
                type="button"
                onClick={() =>
                  speakReply(
                    "Alright. Let's keep today realistic and avoid adding five more tasks at midnight.",
                    true,
                  )
                }
                className={`${tokens.secondaryButtonClass} px-2.5 py-1 text-[11px]`}
              >
                Preview Voice
              </button>
            </div>

            <select
              value={voiceConfig.mode}
              onChange={(e) => updateVoice({ mode: e.target.value as VoiceEngineMode })}
              className={`${tokens.inputClass} w-full px-3 py-1.5 text-xs font-mono`}
            >
              <option value="edge_neural">Max Neural Voice (Human Studio Quality · Free)</option>
              <option value="gemini_tts">Gemini 3.8 Neural TTS (uses Gemini Key)</option>
              <option value="openai_tts">OpenAI-Compatible Speech API (tts-1)</option>
              <option value="browser_neural">Browser Built-in Speech (Offline fallback)</option>
            </select>

            {voiceConfig.mode === 'edge_neural' && (
              <select
                value={voiceConfig.edgeVoiceId}
                onChange={(e) => updateVoice({ edgeVoiceId: e.target.value })}
                className={`${tokens.inputClass} w-full px-3 py-1.5 text-xs`}
              >
                {EDGE_NEURAL_VOICES.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label}
                  </option>
                ))}
              </select>
            )}

            {voiceConfig.mode === 'browser_neural' && (
              <select
                value={voiceConfig.browserVoiceName}
                onChange={(e) => updateVoice({ browserVoiceName: e.target.value })}
                className={`${tokens.inputClass} w-full px-3 py-1.5 text-xs`}
              >
                <option value="">Auto-Pick Best Neural Voice (Natural/Online first)</option>
                {browserVoices.map((v) => (
                  <option key={v.name} value={v.name}>
                    {v.name}
                  </option>
                ))}
              </select>
            )}

            <div className="grid grid-cols-2 gap-3 text-[11px] font-mono">
              <label className="space-y-1">
                <span>Pace ({voiceConfig.rate.toFixed(2)}x)</span>
                <input
                  type="range"
                  min={0.8}
                  max={1.2}
                  step={0.02}
                  value={voiceConfig.rate}
                  onChange={(e) => updateVoice({ rate: Number(e.target.value) })}
                  className="w-full"
                />
              </label>
              <label className="space-y-1">
                <span>Pitch ({voiceConfig.pitch.toFixed(2)})</span>
                <input
                  type="range"
                  min={0.75}
                  max={1.15}
                  step={0.02}
                  value={voiceConfig.pitch}
                  onChange={(e) => updateVoice({ pitch: Number(e.target.value) })}
                  className="w-full"
                />
              </label>
            </div>
          </div>

          {/* Multi-Provider AI Switcher & Tester */}
          <form onSubmit={(e) => void handleSaveAndTestAi(e)} className={`${tokens.cardClass} p-5 space-y-3`}>
            <div className="flex items-center justify-between gap-2">
              <span className="font-display font-bold text-sm flex items-center gap-2">
                <Cpu className={`w-4 h-4 ${tokens.accentBlue}`} />
                AI Provider
              </span>
              {ollamaInfo && (
                <span
                  className={`${tokens.badgeClass} ${
                    ollamaInfo.online ? tokens.tagCyanClass : tokens.tagOrangeClass
                  }`}
                >
                  {ollamaInfo.online
                    ? `Ollama Online (${ollamaInfo.models.length})`
                    : 'Ollama Offline'}
                </span>
              )}
            </div>

            <select
              value={aiConfig.provider}
              onChange={(e) =>
                setAiConfig((prev) => ({ ...prev, provider: e.target.value as AiProviderType }))
              }
              className={`${tokens.inputClass} w-full px-3 py-2 text-xs font-mono`}
            >
              <option value="local_llm">Local AI (Ollama — qwen2.5:3b)</option>
              <option value="local_builtin">Max Built-in Engine (Offline Ready)</option>
              <option value="gemini">Google Gemini API (gemini-4-hydrogen)</option>
              <option value="openai_compatible">Custom OpenAI-Compatible API</option>
            </select>

            {aiConfig.provider === 'gemini' && (
              <div className="space-y-2">
                <input
                  type="password"
                  value={aiConfig.geminiApiKey}
                  onChange={(e) =>
                    setAiConfig((prev) => ({ ...prev, geminiApiKey: e.target.value }))
                  }
                  placeholder="Gemini API key..."
                  className={`${tokens.inputClass} w-full px-3 py-1.5 text-xs font-mono`}
                />
                <input
                  type="text"
                  value={aiConfig.geminiModel}
                  onChange={(e) =>
                    setAiConfig((prev) => ({ ...prev, geminiModel: e.target.value }))
                  }
                  placeholder="Model (e.g. gemini-4-hydrogen)"
                  className={`${tokens.inputClass} w-full px-3 py-1.5 text-xs font-mono`}
                />
              </div>
            )}

            {aiConfig.provider === 'local_llm' && (
              <div className="space-y-2">
                <input
                  type="text"
                  value={aiConfig.localEndpoint}
                  onChange={(e) =>
                    setAiConfig((prev) => ({ ...prev, localEndpoint: e.target.value }))
                  }
                  placeholder="/api/ollama/v1"
                  className={`${tokens.inputClass} w-full px-3 py-1.5 text-xs font-mono`}
                />
                <input
                  type="text"
                  value={aiConfig.localModel}
                  onChange={(e) =>
                    setAiConfig((prev) => ({ ...prev, localModel: e.target.value }))
                  }
                  placeholder="qwen2.5:3b"
                  className={`${tokens.inputClass} w-full px-3 py-1.5 text-xs font-mono`}
                />
              </div>
            )}

            {aiConfig.provider === 'openai_compatible' && (
              <div className="space-y-2">
                <input
                  type="text"
                  value={aiConfig.customBaseUrl}
                  onChange={(e) =>
                    setAiConfig((prev) => ({ ...prev, customBaseUrl: e.target.value }))
                  }
                  placeholder="Base URL"
                  className={`${tokens.inputClass} w-full px-3 py-1.5 text-xs font-mono`}
                />
                <input
                  type="password"
                  value={aiConfig.customApiKey}
                  onChange={(e) =>
                    setAiConfig((prev) => ({ ...prev, customApiKey: e.target.value }))
                  }
                  placeholder="API key..."
                  className={`${tokens.inputClass} w-full px-3 py-1.5 text-xs font-mono`}
                />
                <input
                  type="text"
                  value={aiConfig.customModel}
                  onChange={(e) =>
                    setAiConfig((prev) => ({ ...prev, customModel: e.target.value }))
                  }
                  placeholder="Model name"
                  className={`${tokens.inputClass} w-full px-3 py-1.5 text-xs font-mono`}
                />
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className={`${tokens.secondaryButtonClass} w-full py-2 flex items-center justify-center gap-1.5`}
            >
              <Activity className="w-3.5 h-3.5" />
              Save &amp; Test AI Connection
            </button>

            {testStatus && <p className={`text-xs font-mono ${tokens.accentCyan}`}>{testStatus}</p>}
          </form>

          {/* Account & Cloud Sync */}
          <div className={`${tokens.cardClass} p-5 space-y-3`}>
            <div className="flex items-center justify-between">
              <span className="font-display font-bold text-sm flex items-center gap-2">
                <Cloud className={`w-4 h-4 ${tokens.accentCyan}`} />
                Account &amp; Sync
              </span>
              <span className={`${tokens.badgeClass} ${tokens.tagCyanClass}`}>
                {activeSession
                  ? activeSession.mode === 'supabase'
                    ? 'Cloud Synced'
                    : 'Signed In'
                  : 'Local Guest'}
              </span>
            </div>

            {activeSession ? (
              <div className={`${tokens.mutedPanelClass} p-3 flex flex-wrap items-center justify-between gap-2`}>
                <div className="min-w-0">
                  <div className="font-mono text-xs font-semibold truncate">
                    {activeSession.displayName} · {activeSession.email}
                  </div>
                  <div className={`text-[11px] ${tokens.textMuted}`}>
                    {activeSession.mode === 'supabase'
                      ? 'Synced via Supabase Cloud Auth'
                      : isSupabaseConfigured
                        ? 'Private email account (Supabase Ready)'
                        : 'Private email workspace saved locally'}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onOpenAuthModal}
                    className={`${tokens.secondaryButtonClass} px-2.5 py-1 text-xs`}
                  >
                    Manage
                  </button>
                  <button
                    type="button"
                    onClick={onSignOut}
                    className={`${tokens.secondaryButtonClass} px-2.5 py-1 text-xs`}
                  >
                    Sign Out
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className={`text-xs ${tokens.textMuted}`}>
                  Sign in or create an email account to keep your workspace private and switch
                  accounts anytime.
                </span>
                <button
                  type="button"
                  onClick={onOpenAuthModal}
                  className={`${tokens.primaryButtonClass} px-3.5 py-1.5 text-xs`}
                >
                  Email Sign-In / Sign Up
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
