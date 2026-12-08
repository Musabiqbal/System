import { useEffect, useState, type FormEvent, type MouseEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  Bot,
  Check,
  ExternalLink,
  Flame,
  Mic,
  MicOff,
  Minimize2,
  Send,
  Sparkles,
  Timer,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  AiChatMessage,
  AiSuggestion,
  QuietHoursConfig,
  UserIdentityDossier,
} from '../../domain';
import type { DirectionTokens } from '../../design-system/directions';
import {
  askMaxGrounded,
  generateDailyBriefing,
  generateRealityCheck,
  getActiveProviderBadge,
  getMaxProactiveBrief,
  suggestBudgetInsight,
  suggestMissionBreakdown,
  suggestMissionClassification,
  suggestRealisticDailyPlan,
  type MaxSystemSnapshot,
} from '../../services/aiAssistantService';
import { extractIdentityWithActiveAi } from '../../services/userIdentityExtractor';
import {
  isVoiceInputSupported,
  loadVoiceConfig,
  saveVoiceConfig,
  speakAsMax,
  startVoiceInput,
  stopMaxSpeaking,
} from '../../services/voiceService';
import {
  HamsterMascotSvg,
  type HamsterActivity,
  type HamsterContextProp,
  type HamsterMood,
} from './HamsterMascotSvg';

interface HamsterCompanionDockProps {
  variant?: 'rail' | 'floating';
  mood: HamsterMood;
  contextProp: HamsterContextProp;
  quietHours: QuietHoursConfig;
  statusLine?: string;
  tokens: DirectionTokens;
  snapshot: MaxSystemSnapshot;
  conversation: AiChatMessage[];
  pendingSuggestions: AiSuggestion[];
  onAppendChatMessage: (msg: AiChatMessage) => void;
  onAddSuggestion: (s: AiSuggestion) => void;
  onApproveSuggestion: (s: AiSuggestion) => void;
  onDismissSuggestion: (id: string) => void;
  onSetMood: (m: HamsterMood) => void;
  onUpdateUserIdentity: (next: UserIdentityDossier, capturedFields: string[]) => void;
  onLaunchFocus?: (missionId?: string) => void;
}

const CYCLE_ACTIVITIES: Exclude<HamsterActivity, 'auto'>[] = [
  'code_desk',
  'wheel_sprint',
  'espresso_sip',
  'audit_clipboard',
];

const ACTIVITY_LABELS: Record<HamsterActivity, string> = {
  auto: 'Auto Cycle',
  wheel_sprint: 'Wheel Sprint',
  code_desk: 'Terminal',
  espresso_sip: 'Espresso',
  audit_clipboard: 'Audit',
  focus_zen: 'Flow State',
  celebrate_cheer: 'Cheer Flip',
};

const PET_QUIPS = [
  'Focus sharp. Cheeks stocked.',
  'Touch the glasses again and I audit your Inbox.',
  'Wheel telemetry nominal. Keep moving.',
  'Wait—did we actually lock today’s plan yet?',
  'Mildly caffeinated and quietly judging impulse buys.',
];

export function HamsterCompanionDock({
  variant = 'floating',
  mood,
  contextProp,
  quietHours,
  statusLine,
  tokens,
  snapshot,
  conversation,
  pendingSuggestions,
  onAppendChatMessage,
  onAddSuggestion,
  onApproveSuggestion,
  onDismissSuggestion,
  onSetMood,
  onUpdateUserIdentity,
  onLaunchFocus,
}: HamsterCompanionDockProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [deskPetOpen, setDeskPetOpen] = useState(variant === 'rail');
  const [pinnedActivity, setPinnedActivity] = useState<HamsterActivity>('auto');
  const [cycleIdx, setCycleIdx] = useState(0);
  const [lookOffset, setLookOffset] = useState<{ x: number; y: number } | undefined>(undefined);
  const [petQuip, setPetQuip] = useState<string | null>(null);
  const [petSparkId, setPetSparkId] = useState(0);

  const [question, setQuestion] = useState('');
  const [busy, setBusy] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(() => loadVoiceConfig().enabled);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isListening, setIsListening] = useState(false);

  useEffect(() => {
    if (pinnedActivity !== 'auto' || mood === 'sleeping') return;
    const id = window.setInterval(() => {
      setCycleIdx((prev) => (prev + 1) % CYCLE_ACTIVITIES.length);
    }, 9000);
    return () => window.clearInterval(id);
  }, [pinnedActivity, mood]);

  const effectiveActivity: HamsterActivity =
    pinnedActivity !== 'auto'
      ? pinnedActivity
      : mood !== 'idle'
        ? 'auto'
        : CYCLE_ACTIVITIES[cycleIdx];

  const inboxMissions = snapshot.missions.filter((m) => m.status === 'Inbox');
  const openPlanned = snapshot.missions.filter(
    (m) => m.status === 'Planned' || m.status === 'In Progress',
  );

  const proactiveLine = petQuip || statusLine || getMaxProactiveBrief(snapshot);

  const triggerPetReaction = () => {
    setPetSparkId((n) => n + 1);
    setPetQuip(PET_QUIPS[Math.floor(Math.random() * PET_QUIPS.length)]);
    setPinnedActivity((curr) => (curr === 'wheel_sprint' ? 'celebrate_cheer' : 'wheel_sprint'));
    window.setTimeout(() => {
      setPetQuip(null);
      setPinnedActivity('auto');
    }, 3200);
  };

  const handleStageMouseMove = (e: MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const y = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    setLookOffset({ x, y });
  };

  const speakReply = (text: string, forceSpeak = false) => {
    if (!voiceEnabled && !forceSpeak) return;
    void speakAsMax(text, {
      quietHours,
      forceSpeak,
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
    });
  };

  const pushMaxMessage = (text: string, providerLabel = 'Max') => {
    onAppendChatMessage({
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      role: 'max',
      text,
      providerLabel,
      createdAt: new Date().toISOString(),
    });
  };

  const handleDailyBriefing = async () => {
    setBusy(true);
    onSetMood('thinking');
    const res = await generateDailyBriefing(snapshot);
    pushMaxMessage(res.text, res.providerLabel);
    setBusy(false);
    onSetMood('idle');
    speakReply(res.text);
  };

  const handleRealityCheck = async () => {
    setBusy(true);
    onSetMood('skeptical');
    setPinnedActivity('audit_clipboard');
    const res = await generateRealityCheck(snapshot);
    pushMaxMessage(res.text, res.providerLabel);
    setBusy(false);
    speakReply(res.text);
  };

  const handleTriageInbox = async () => {
    const firstInbox = inboxMissions[0];
    if (!firstInbox) {
      const msg = "Inbox is actually clean. Don't ruin it.";
      pushMaxMessage(msg);
      speakReply(msg);
      return;
    }
    setBusy(true);
    onSetMood('thinking');
    const res = await suggestMissionClassification(firstInbox);
    onAddSuggestion(res.suggestion);
    speakReply(`Rated ${firstInbox.title}. Approve whenever you're ready.`);
    setBusy(false);
    onSetMood('idle');
  };

  const handleBreakdown = async () => {
    const target = openPlanned[0];
    if (!target) return;
    setBusy(true);
    onSetMood('thinking');
    const res = await suggestMissionBreakdown(target);
    onAddSuggestion(res.suggestion);
    speakReply(`Broke ${target.title} down into three manageable steps.`);
    setBusy(false);
    onSetMood('idle');
  };

  const handleBudgetCheck = async () => {
    setBusy(true);
    onSetMood('thinking');
    const res = await suggestBudgetInsight({
      wallet: snapshot.wallet,
      pools: snapshot.pools,
      expectedIncomes: snapshot.expectedIncomes,
    });
    onAddSuggestion(res.suggestion);
    speakReply(res.suggestion.rationale);
    setBusy(false);
    onSetMood('idle');
  };

  const handlePlanToday = async () => {
    setBusy(true);
    onSetMood('thinking');
    const res = await suggestRealisticDailyPlan(snapshot.missions);
    onAddSuggestion(res.suggestion);
    speakReply(res.suggestion.title);
    setBusy(false);
    onSetMood('idle');
  };

  const sendQuestion = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed) return;
    setQuestion('');
    onAppendChatMessage({
      id: `msg-u-${Date.now()}`,
      role: 'user',
      text: trimmed,
      createdAt: new Date().toISOString(),
    });

    setBusy(true);
    onSetMood('thinking');
    let activeIdentity = snapshot.userIdentity;
    try {
      const extracted = await extractIdentityWithActiveAi(trimmed, snapshot.userIdentity);
      if (extracted.capturedFields.length > 0) {
        activeIdentity = extracted.nextIdentity;
        onUpdateUserIdentity(extracted.nextIdentity, extracted.capturedFields);
      }
    } catch {
      // keep existing dossier on extraction failure
    }
    const res = await askMaxGrounded(trimmed, { ...snapshot, userIdentity: activeIdentity });
    pushMaxMessage(res.reply, res.providerLabel);
    if (res.proposedSuggestion) {
      onAddSuggestion(res.proposedSuggestion);
    }
    setBusy(false);
    onSetMood(res.callOutBadDecision ? 'skeptical' : 'idle');
    speakReply(res.reply);
  };

  const handleAsk = (e: FormEvent) => {
    e.preventDefault();
    void sendQuestion(question);
  };

  const handleMic = () => {
    if (isListening) return;
    setIsListening(true);
    startVoiceInput({
      onTranscript: (text) => {
        void sendQuestion(text);
      },
      onEnd: () => setIsListening(false),
    });
  };

  const activePending = pendingSuggestions.filter((s) => s.status === 'pending');

  const drawerNode = drawerOpen ? (
    <div
      className={`${tokens.cardElevatedClass} ${tokens.textPrimary} fixed z-50 w-[calc(100vw-2rem)] max-w-sm p-4 space-y-3 ${
        variant === 'rail' ? 'bottom-4 left-60' : 'bottom-32 right-4'
      }`}
      onMouseMove={handleStageMouseMove}
      onMouseLeave={() => setLookOffset(undefined)}
    >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={triggerPetReaction}
                title="Pat Max / Spin Wheel"
                className="relative shrink-0 cursor-pointer"
              >
                <HamsterMascotSvg
                  mood={busy ? 'thinking' : mood}
                  contextProp={contextProp}
                  activity={effectiveActivity}
                  isSpeaking={isSpeaking}
                  lookOffset={lookOffset}
                  size={60}
                  accentHex={tokens.chartStrokePrimary}
                />
                {petSparkId > 0 && (
                  <span
                    key={petSparkId}
                    className={`pointer-events-none absolute -top-2 right-0 font-mono text-[10px] font-bold animate-pop-rise ${tokens.accentOrange}`}
                  >
                    +XP!
                  </span>
                )}
              </button>
              <div>
                <div className="font-display font-bold text-sm flex items-center gap-1.5">
                  MAX // Systems Manager
                  {activePending.length > 0 && (
                    <span className={`${tokens.badgeClass} ${tokens.tagOrangeClass}`}>
                      {activePending.length}
                    </span>
                  )}
                </div>
                <div className={`font-mono text-[10px] ${tokens.textMuted}`}>
                  {ACTIVITY_LABELS[effectiveActivity]} · {getActiveProviderBadge()}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  if (isSpeaking) {
                    stopMaxSpeaking();
                    setIsSpeaking(false);
                  } else {
                    const next = !voiceEnabled;
                    setVoiceEnabled(next);
                    const cfg = loadVoiceConfig();
                    saveVoiceConfig({ ...cfg, enabled: next });
                  }
                }}
                aria-label={voiceEnabled ? 'Mute Max voice' : 'Enable Max voice'}
                title={voiceEnabled ? 'Voice Enabled (respects Quiet Hours)' : 'Voice Muted'}
                className={`p-1.5 rounded-md ${tokens.textMuted} hover:opacity-100`}
              >
                {voiceEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close Max AI drawer"
                className={`p-1 rounded-md ${tokens.textMuted} hover:opacity-100`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <p className={`text-[11px] font-mono ${tokens.accentCyan}`}>{proactiveLine}</p>

          {/* Choreography Switcher Pills */}
          <div className="flex flex-wrap items-center gap-1">
            {(
              [
                ['auto', 'Auto'],
                ['wheel_sprint', 'Wheel'],
                ['code_desk', 'Code'],
                ['espresso_sip', 'Coffee'],
                ['focus_zen', 'Focus'],
                ['celebrate_cheer', 'Cheer'],
              ] as [HamsterActivity, string][]
            ).map(([act, label]) => (
              <button
                key={act}
                type="button"
                onClick={() => setPinnedActivity(act)}
                className={`px-2 py-0.5 rounded-full font-mono text-[10px] transition ${
                  pinnedActivity === act
                    ? tokens.primaryButtonClass
                    : `${tokens.mutedPanelClass} opacity-75 hover:opacity-100`
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Real Assistant Actions */}
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleDailyBriefing()}
              className={`${tokens.primaryButtonClass} px-2.5 py-1 text-[11px]`}
            >
              Daily Briefing
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleRealityCheck()}
              className={`${tokens.secondaryButtonClass} px-2.5 py-1 text-[11px] flex items-center gap-1`}
            >
              <Flame className={`w-3 h-3 ${tokens.accentOrange}`} />
              Reality Check
            </button>
            {onLaunchFocus && (
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  onLaunchFocus(openPlanned[0]?.id);
                }}
                className={`${tokens.secondaryButtonClass} px-2.5 py-1 text-[11px] flex items-center gap-1`}
              >
                <Timer className={`w-3 h-3 ${tokens.accentCyan}`} />
                Focus With Max
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleTriageInbox()}
              className={`${tokens.secondaryButtonClass} px-2.5 py-1 text-[11px]`}
            >
              Triage Inbox ({inboxMissions.length})
            </button>
            <button
              type="button"
              disabled={busy || openPlanned.length === 0}
              onClick={() => void handleBreakdown()}
              className={`${tokens.secondaryButtonClass} px-2.5 py-1 text-[11px]`}
            >
              Break Down Next
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handlePlanToday()}
              className={`${tokens.secondaryButtonClass} px-2.5 py-1 text-[11px]`}
            >
              Plan Today
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleBudgetCheck()}
              className={`${tokens.secondaryButtonClass} px-2.5 py-1 text-[11px]`}
            >
              Budget Coach
            </button>
          </div>

          {activePending.length > 0 && (
            <div className="space-y-2 max-h-36 overflow-y-auto pr-1">
              {activePending.map((s) => (
                <div key={s.id} className={`${tokens.mutedPanelClass} p-2.5 space-y-1.5`}>
                  <div className="font-display font-semibold text-xs">{s.title}</div>
                  <div className={`font-mono text-[11px] ${tokens.accentCyan}`}>{s.summary}</div>
                  <p className={`text-[11px] ${tokens.textSecondary}`}>{s.rationale}</p>
                  <div className="flex items-center gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => onApproveSuggestion(s)}
                      className={`${tokens.primaryButtonClass} px-2.5 py-1 flex items-center gap-1`}
                    >
                      <Check className="w-3 h-3" />
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => onDismissSuggestion(s.id)}
                      className={`font-mono text-[11px] ${tokens.textMuted} hover:underline`}
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {conversation.length > 0 && (
            <div className="space-y-1.5 max-h-36 overflow-y-auto text-xs pr-1">
              {conversation.slice(-4).map((msg) => (
                <div
                  key={msg.id}
                  className={`p-2 rounded-lg ${
                    msg.role === 'user'
                      ? `${tokens.mutedPanelClass} ml-6`
                      : `border border-current/15 mr-4`
                  }`}
                >
                  <div className="flex items-center justify-between mb-0.5">
                    <span className="font-mono text-[10px] uppercase opacity-60">
                      {msg.role === 'user' ? 'You' : 'Max'}
                    </span>
                    {msg.role === 'max' && (
                      <button
                        type="button"
                        onClick={() => speakReply(msg.text, true)}
                        aria-label="Speak reply aloud"
                        className={`opacity-65 hover:opacity-100 ${tokens.accentBlue}`}
                      >
                        <Volume2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                  {msg.text}
                </div>
              ))}
            </div>
          )}

          <form onSubmit={handleAsk} className="flex gap-1.5">
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder='Ask Max or say "Remember ..."'
              className={`${tokens.inputClass} flex-1 px-2.5 py-1.5 text-xs`}
            />
            {isVoiceInputSupported() && (
              <button
                type="button"
                onClick={handleMic}
                aria-label="Talk to Max"
                className={`${tokens.secondaryButtonClass} px-2 py-1.5 ${
                  isListening ? 'ring-2 ring-orange-500' : ''
                }`}
              >
                {isListening ? (
                  <MicOff className="w-3.5 h-3.5 text-orange-500" />
                ) : (
                  <Mic className="w-3.5 h-3.5" />
                )}
              </button>
            )}
            <button
              type="submit"
              disabled={busy}
              aria-label="Send message to Max"
              className={`${tokens.primaryButtonClass} px-2.5 py-1.5`}
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
  ) : null;

  const deskPetNode =
    variant === 'rail' && deskPetOpen && !drawerOpen && contextProp !== 'ai' ? (
      <div
        className={`hidden md:flex group fixed bottom-4 right-4 z-40 flex-col items-end select-none pointer-events-none ${tokens.textPrimary}`}
        onMouseMove={handleStageMouseMove}
        onMouseLeave={() => setLookOffset(undefined)}
      >
        {/* Compact Hover-Only Telemetry Pill (seamless bridge via pb-2 so hover never drops) */}
        <div
          className={`pb-2 transition-all duration-200 ${
            petQuip
              ? 'opacity-100 translate-y-0 pointer-events-auto'
              : 'opacity-0 translate-y-1 pointer-events-none group-hover:opacity-100 group-hover:translate-y-0 group-hover:pointer-events-auto'
          }`}
        >
          <div className={`${tokens.cardElevatedClass} max-w-[215px] px-3 py-2 text-xs space-y-1.5`}>
            <div className="flex items-center justify-between gap-2">
              <span className={`font-mono text-[10px] uppercase font-semibold ${tokens.accentBlue}`}>
                MAX · {ACTIVITY_LABELS[effectiveActivity]}
              </span>
              <button
                type="button"
                onClick={() => setDeskPetOpen(false)}
                aria-label="Minimize desktop hamster companion"
                title="Dock back into sidebar"
                className={`opacity-60 hover:opacity-100 ${tokens.textMuted}`}
              >
                <Minimize2 className="w-3 h-3" />
              </button>
            </div>
            <p className={`text-[11px] leading-snug ${tokens.textSecondary}`}>{proactiveLine}</p>
            <div className="flex items-center gap-1 pt-0.5">
              <button
                type="button"
                onClick={triggerPetReaction}
                className={`${tokens.mutedPanelClass} px-2 py-0.5 text-[10px] font-mono hover:opacity-100`}
              >
                Spin Wheel
              </button>
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className={`${tokens.primaryButtonClass} px-2 py-0.5 text-[10px]`}
              >
                Talk
              </button>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          aria-label="Interact with Max desk companion"
          className="pointer-events-auto relative cursor-pointer rounded-full p-1 transition-transform hover:scale-105"
        >
          <HamsterMascotSvg
            mood={busy ? 'thinking' : mood}
            contextProp={contextProp}
            activity={effectiveActivity}
            isSpeaking={isSpeaking}
            lookOffset={lookOffset}
            size={76}
            accentHex={tokens.chartStrokePrimary}
          />
          {petSparkId > 0 && (
            <span
              key={petSparkId}
              className={`pointer-events-none absolute -top-2 right-2 font-mono text-xs font-bold animate-pop-rise ${tokens.accentOrange}`}
            >
              ✦
            </span>
          )}
        </button>
      </div>
    ) : null;

  return (
    <>
      {typeof document !== 'undefined' && drawerNode ? createPortal(drawerNode, document.body) : drawerNode}
      {typeof document !== 'undefined' && deskPetNode ? createPortal(deskPetNode, document.body) : deskPetNode}

      {/* Rail / Mobile Dock Trigger */}
      <div className="relative">
        <button
          type="button"
          onClick={() => setDrawerOpen((v) => !v)}
          aria-label="Open Max AI Hamster Manager"
          className={
            variant === 'rail'
              ? `${tokens.cardElevatedClass} w-full px-2.5 py-2 flex items-center gap-2 hover:scale-[1.01] transition-transform text-left`
              : `${tokens.cardElevatedClass} fixed bottom-16 right-4 z-40 px-3 py-2 flex items-center gap-2.5 max-w-[240px] hover:scale-[1.02] transition-transform text-left`
          }
        >
          <div className="shrink-0">
            {variant === 'floating' ? (
              <HamsterMascotSvg
                mood={busy ? 'thinking' : mood}
                contextProp={contextProp}
                activity={effectiveActivity}
                isSpeaking={isSpeaking}
                size={44}
                accentHex={tokens.chartStrokePrimary}
              />
            ) : (
              <div className={`${tokens.mutedPanelClass} p-2 rounded-lg`}>
                <Bot className={`w-4 h-4 ${tokens.accentBlue}`} />
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="font-display font-bold text-xs">MAX AI</span>
              <Sparkles className={`w-3 h-3 ${tokens.accentOrange}`} />
              {activePending.length > 0 && (
                <span className="w-2 h-2 rounded-full bg-orange-500 animate-pulse" />
              )}
            </div>
            <p className={`text-[11px] truncate ${tokens.textSecondary}`}>{proactiveLine}</p>
          </div>
        </button>

        {variant === 'rail' && !deskPetOpen && (
          <button
            type="button"
            onClick={() => setDeskPetOpen(true)}
            aria-label="Pop out Max desktop companion"
            title="Pop out Max desktop pet"
            className={`hidden md:flex absolute -top-2 -right-2 p-1 rounded-full ${tokens.secondaryButtonClass}`}
          >
            <ExternalLink className="w-3 h-3" />
          </button>
        )}
      </div>
    </>
  );
}
