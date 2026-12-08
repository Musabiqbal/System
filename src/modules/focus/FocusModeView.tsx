import { useEffect, useRef, useState } from 'react';
import { Check, Pause, Play, Square, Volume2, VolumeX } from 'lucide-react';
import type { Mission } from '../../domain';
import type { DirectionTokens } from '../../design-system/directions';

interface FocusModeViewProps {
  missions: Mission[];
  initialMissionId?: string;
  tokens: DirectionTokens;
  onFocusStateChange?: (isActive: boolean) => void;
  onSessionComplete: (minutesFocused: number) => void;
  onToggleMissionComplete?: (missionId: string) => void;
  onAppendMissionNote?: (missionId: string, note: string) => void;
}

type FocusPreset = '25m' | '50m' | 'custom' | 'no-timer';
type AmbienceType = 'none' | 'rain' | 'lab_hum';

export function FocusModeView({
  missions,
  initialMissionId,
  tokens,
  onFocusStateChange,
  onSessionComplete,
  onToggleMissionComplete,
  onAppendMissionNote,
}: FocusModeViewProps) {
  const [preset, setPreset] = useState<FocusPreset>('25m');
  const [customMinutes, setCustomMinutes] = useState(35);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [running, setRunning] = useState(false);
  const [selectedMissionId, setSelectedMissionId] = useState<string>(initialMissionId ?? '');
  const [notes, setNotes] = useState('');
  const [ambience, setAmbience] = useState<AmbienceType>('none');
  const [logMsg, setLogMsg] = useState<string | null>(null);
  const [completedMissionPromptId, setCompletedMissionPromptId] = useState<string | null>(null);

  useEffect(() => {
    if (initialMissionId) setSelectedMissionId(initialMissionId);
  }, [initialMissionId]);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const noiseNodeRef = useRef<AudioNode | null>(null);

  const openMissions = missions.filter((m) => m.status === 'Planned' || m.status === 'In Progress');
  const targetSeconds =
    preset === '25m'
      ? 25 * 60
      : preset === '50m'
        ? 50 * 60
        : preset === 'custom'
          ? Math.max(1, customMinutes) * 60
          : null;

  useEffect(() => {
    onFocusStateChange?.(running);
  }, [running, onFocusStateChange]);

  const finalizeNotesAndPrompt = () => {
    if (selectedMissionId && notes.trim()) {
      onAppendMissionNote?.(selectedMissionId, notes.trim());
    }
    if (selectedMissionId) {
      setCompletedMissionPromptId(selectedMissionId);
    }
  };

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((prev) => {
        const next = prev + 1;
        if (targetSeconds !== null && next >= targetSeconds) {
          setRunning(false);
          onSessionComplete(Math.round(targetSeconds / 60));
          setLogMsg(`Session complete (${Math.round(targetSeconds / 60)}m logged).`);
          finalizeNotesAndPrompt();
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, targetSeconds, onSessionComplete]);

  // Simple Web Audio soft ambient noise generator
  useEffect(() => {
    const stopAmbience = () => {
      try {
        noiseNodeRef.current?.disconnect();
        void audioCtxRef.current?.close();
      } catch {
        // ignore
      }
      noiseNodeRef.current = null;
      audioCtxRef.current = null;
    };

    if (!running || ambience === 'none') {
      stopAmbience();
      return;
    }

    try {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      audioCtxRef.current = ctx;

      if (ambience === 'lab_hum') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = 110;
        gain.gain.value = 0.025;
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        noiseNodeRef.current = osc;
      } else {
        const bufferSize = ctx.sampleRate * 2;
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          data[i] = (Math.random() * 2 - 1) * 0.08;
        }
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.loop = true;
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 600;
        const gain = ctx.createGain();
        gain.gain.value = 0.15;
        source.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        source.start();
        noiseNodeRef.current = source;
      }
    } catch {
      // ignore autoplay block
    }

    return stopAmbience;
  }, [running, ambience]);

  const handleStopEarly = () => {
    setRunning(false);
    const mins = Math.max(1, Math.round(elapsedSeconds / 60));
    if (elapsedSeconds > 10) {
      onSessionComplete(mins);
      setLogMsg(`Ended peacefully at ${mins}m — no penalty applied.`);
      finalizeNotesAndPrompt();
    } else {
      setLogMsg('Session reset cleanly — zero penalties.');
    }
    setElapsedSeconds(0);
  };

  const promptMission = completedMissionPromptId
    ? openMissions.find((m) => m.id === completedMissionPromptId)
    : undefined;

  const displaySeconds =
    targetSeconds !== null ? Math.max(0, targetSeconds - elapsedSeconds) : elapsedSeconds;
  const mm = String(Math.floor(displaySeconds / 60)).padStart(2, '0');
  const ss = String(displaySeconds % 60).padStart(2, '0');

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div className={`${tokens.cardElevatedClass} p-6 sm:p-8 text-center space-y-5`}>
        <div className="flex flex-wrap justify-center gap-2">
          {(['25m', '50m', 'custom', 'no-timer'] as FocusPreset[]).map((p) => (
            <button
              key={p}
              type="button"
              disabled={running}
              onClick={() => {
                setPreset(p);
                setElapsedSeconds(0);
              }}
              className={
                preset === p
                  ? `${tokens.primaryButtonClass} px-3.5 py-1.5`
                  : `${tokens.secondaryButtonClass} px-3.5 py-1.5`
              }
            >
              {p === 'no-timer' ? 'No-Timer Flow' : p.toUpperCase()}
            </button>
          ))}
        </div>

        {preset === 'custom' && !running && (
          <div className="flex items-center justify-center gap-2 text-xs font-mono">
            <span>Minutes:</span>
            <input
              type="number"
              min={1}
              max={180}
              value={customMinutes}
              onChange={(e) => setCustomMinutes(Number(e.target.value) || 25)}
              className={`${tokens.inputClass} w-20 px-2 py-1 text-center`}
            />
          </div>
        )}

        <div className="py-2">
          <div className={`font-mono text-6xl sm:text-7xl font-bold tracking-tight ${tokens.accentBlue}`}>
            {mm}:{ss}
          </div>
          <p className={`text-xs font-mono mt-2 ${tokens.textMuted}`}>
            {preset === 'no-timer' ? 'Elapsed Focus Time' : 'Remaining Focus Block'}
          </p>
        </div>

        <div className="flex justify-center gap-3">
          <button
            type="button"
            onClick={() => setRunning((r) => !r)}
            className={`${tokens.primaryButtonClass} px-6 py-2.5 flex items-center gap-2`}
          >
            {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            {running ? 'Pause' : elapsedSeconds > 0 ? 'Resume' : 'Start Focus'}
          </button>

          {(running || elapsedSeconds > 0) && (
            <button
              type="button"
              onClick={handleStopEarly}
              className={`${tokens.secondaryButtonClass} px-4 py-2.5 flex items-center gap-1.5`}
            >
              <Square className="w-3.5 h-3.5" />
              Finish Early (No Penalty)
            </button>
          )}
        </div>

        {logMsg && <p className={`text-xs font-mono ${tokens.accentCyan}`}>{logMsg}</p>}

        {promptMission && onToggleMissionComplete && (
          <div className="pt-1 flex justify-center">
            <button
              type="button"
              onClick={() => {
                onToggleMissionComplete(promptMission.id);
                setCompletedMissionPromptId(null);
              }}
              className={`${tokens.secondaryButtonClass} px-3.5 py-1.5 text-xs flex items-center gap-1.5`}
            >
              <Check className="w-3.5 h-3.5" />
              Mark &quot;{promptMission.title}&quot; Completed (+XP)
            </button>
          </div>
        )}
      </div>

      {/* Mission Link, Ambience & Session Notes */}
      <div className={`${tokens.cardClass} p-5 space-y-4`}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="space-y-1 text-xs font-mono block">
            <span className="opacity-75">Linked Mission (Optional)</span>
            <select
              value={selectedMissionId}
              onChange={(e) => setSelectedMissionId(e.target.value)}
              className={`${tokens.inputClass} w-full px-3 py-2 text-xs`}
            >
              <option value="">Free deep work</option>
              {openMissions.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-xs font-mono block">
            <span className="opacity-75 flex items-center gap-1">
              {ambience === 'none' ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              Optional Ambience
            </span>
            <select
              value={ambience}
              onChange={(e) => setAmbience(e.target.value as AmbienceType)}
              className={`${tokens.inputClass} w-full px-3 py-2 text-xs`}
            >
              <option value="none">Silent</option>
              <option value="rain">Soft Rain Noise</option>
              <option value="lab_hum">Low Lab Hum</option>
            </select>
          </label>
        </div>

        <label className="space-y-1 text-xs font-mono block">
          <span className="opacity-75">Session Notes</span>
          <textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Jot down thoughts, blockers, or next step..."
            className={`${tokens.inputClass} w-full px-3 py-2 text-sm`}
          />
        </label>
      </div>
    </div>
  );
}
