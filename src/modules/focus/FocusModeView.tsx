import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  BookmarkPlus,
  Check,
  Clock,
  Headphones,
  Link2,
  Pause,
  Play,
  Radio,
  Square,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { FocusSession, Mission, SavedAudioStation } from '../../domain';
import type { DirectionTokens } from '../../design-system/directions';

interface FocusModeViewProps {
  missions: Mission[];
  focusHistory: FocusSession[];
  savedStations: SavedAudioStation[];
  initialMissionId?: string;
  tokens: DirectionTokens;
  onFocusStateChange?: (isActive: boolean) => void;
  onRecordFocusSession: (session: Omit<FocusSession, 'id'>) => void;
  onDeleteFocusSession: (sessionId: string) => void;
  onSaveAudioStation: (station: Omit<SavedAudioStation, 'id'>) => void;
  onDeleteAudioStation: (stationId: string) => void;
  onToggleMissionComplete?: (missionId: string) => void;
  onAppendMissionNote?: (missionId: string, note: string) => void;
}

type FocusPreset = '25m' | '50m' | 'custom' | 'no-timer';
type AmbienceType = FocusSession['ambience'];

const CURATED_WEB_STREAMS: { title: string; subtitle: string; url: string }[] = [
  {
    title: 'SomaFM · Groove Salad',
    subtitle: 'Ambient & chill beats for deep focus',
    url: 'https://ice1.somafm.com/groovesalad-128-mp3',
  },
  {
    title: 'SomaFM · Drone Zone',
    subtitle: 'Atmospheric deep ambient without drums',
    url: 'https://ice1.somafm.com/dronezone-128-mp3',
  },
  {
    title: 'SomaFM · Deep Space One',
    subtitle: 'Deep ambient electronic exploration',
    url: 'https://ice1.somafm.com/deepspaceone-128-mp3',
  },
  {
    title: 'SomaFM · Lush',
    subtitle: 'Mellow vocal electronic & chill',
    url: 'https://ice1.somafm.com/lush-128-mp3',
  },
  {
    title: 'SomaFM · Fluid',
    subtitle: 'Instrumental hip-hop, future soul & study beats',
    url: 'https://ice1.somafm.com/fluid-128-mp3',
  },
];

function parseMediaEmbed(rawUrl: string): { kind: 'audio' | 'embed'; src: string } | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();

    if (host === 'youtu.be') {
      const id = parsed.pathname.replace(/^\/+/, '').split('/')[0];
      if (id) return { kind: 'embed', src: `https://www.youtube-nocookie.com/embed/${id}` };
    }
    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com') {
      const list = parsed.searchParams.get('list');
      const v = parsed.searchParams.get('v');
      if (v) {
        return {
          kind: 'embed',
          src: list
            ? `https://www.youtube-nocookie.com/embed/${v}?list=${encodeURIComponent(list)}`
            : `https://www.youtube-nocookie.com/embed/${v}`,
        };
      }
      if (list) {
        return {
          kind: 'embed',
          src: `https://www.youtube-nocookie.com/embed/videoseries?list=${encodeURIComponent(list)}`,
        };
      }
    }
    if (host === 'open.spotify.com' && !parsed.pathname.startsWith('/embed/')) {
      return {
        kind: 'embed',
        src: `https://open.spotify.com/embed${parsed.pathname}`,
      };
    }
    return { kind: 'audio', src: trimmed };
  } catch {
    return null;
  }
}

export function FocusModeView({
  missions,
  focusHistory,
  savedStations,
  initialMissionId,
  tokens,
  onFocusStateChange,
  onRecordFocusSession,
  onDeleteFocusSession,
  onSaveAudioStation,
  onDeleteAudioStation,
  onToggleMissionComplete,
  onAppendMissionNote,
}: FocusModeViewProps) {
  const [preset, setPreset] = useState<FocusPreset>('25m');
  const [customMinutes, setCustomMinutes] = useState(35);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [running, setRunning] = useState(false);
  const [sessionStartedAt, setSessionStartedAt] = useState<string | null>(null);
  const [selectedMissionId, setSelectedMissionId] = useState<string>(initialMissionId ?? '');
  const [notes, setNotes] = useState('');

  // Rich Focus Audio Studio state
  const [ambience, setAmbience] = useState<AmbienceType>('rain');
  const [audioPreviewPlaying, setAudioPreviewPlaying] = useState(false);
  const [volume, setVolume] = useState(0.45);
  const [streamUrl, setStreamUrl] = useState(CURATED_WEB_STREAMS[0].url);
  const [streamTitle, setStreamTitle] = useState(CURATED_WEB_STREAMS[0].title);
  const [urlError, setUrlError] = useState<string | null>(null);

  const [logMsg, setLogMsg] = useState<string | null>(null);
  const [completedMissionPromptId, setCompletedMissionPromptId] = useState<string | null>(null);

  useEffect(() => {
    if (initialMissionId) setSelectedMissionId(initialMissionId);
  }, [initialMissionId]);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const cleanupFnsRef = useRef<(() => void)[]>([]);
  const masterGainRef = useRef<GainNode | null>(null);
  const htmlAudioRef = useRef<HTMLAudioElement | null>(null);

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

  const recordCompletedBlock = (seconds: number, status: FocusSession['status']) => {
    const mins = Math.max(1, Math.round(seconds / 60));
    onRecordFocusSession({
      missionId: selectedMissionId || undefined,
      mode: preset,
      plannedMinutes: targetSeconds ? Math.round(targetSeconds / 60) : undefined,
      elapsedSeconds: seconds,
      status,
      notes: notes.trim(),
      ambience,
      streamTitle: ambience === 'url_stream' ? streamTitle : undefined,
      streamUrl: ambience === 'url_stream' ? streamUrl : undefined,
      startedAt: sessionStartedAt ?? new Date(Date.now() - seconds * 1000).toISOString(),
      endedAt: new Date().toISOString(),
    });
    if (selectedMissionId && notes.trim()) {
      onAppendMissionNote?.(selectedMissionId, notes.trim());
    }
    if (selectedMissionId) {
      setCompletedMissionPromptId(selectedMissionId);
    }
    return mins;
  };

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((prev) => {
        const next = prev + 1;
        if (targetSeconds !== null && next >= targetSeconds) {
          setRunning(false);
          const mins = recordCompletedBlock(targetSeconds, 'completed');
          setLogMsg(`Session complete (${mins}m logged to Focus History).`);
          setSessionStartedAt(null);
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, targetSeconds]);

  // Adjust live WebAudio + HTML5 Audio volume
  useEffect(() => {
    if (masterGainRef.current && audioCtxRef.current) {
      masterGainRef.current.gain.setTargetAtTime(
        volume,
        audioCtxRef.current.currentTime,
        0.05,
      );
    }
    if (htmlAudioRef.current) {
      htmlAudioRef.current.volume = volume;
    }
  }, [volume]);

  const shouldPlaySynth =
    (running || audioPreviewPlaying) && ambience !== 'none' && ambience !== 'url_stream';

  // Rich multi-layered Web Audio synthesis for offline soundscapes
  useEffect(() => {
    const stopSynth = () => {
      cleanupFnsRef.current.forEach((fn) => {
        try {
          fn();
        } catch {
          // ignore
        }
      });
      cleanupFnsRef.current = [];
      masterGainRef.current = null;
      if (audioCtxRef.current) {
        try {
          void audioCtxRef.current.close();
        } catch {
          // ignore
        }
        audioCtxRef.current = null;
      }
    };

    if (!shouldPlaySynth) {
      stopSynth();
      return;
    }

    try {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      audioCtxRef.current = ctx;

      const master = ctx.createGain();
      master.gain.value = volume;
      master.connect(ctx.destination);
      masterGainRef.current = master;

      const makeNoiseBuffer = (brown = false) => {
        const bufferSize = ctx.sampleRate * 4;
        const buffer = ctx.createBuffer(2, bufferSize, ctx.sampleRate);
        for (let ch = 0; ch < 2; ch += 1) {
          const data = buffer.getChannelData(ch);
          let b0 = 0;
          let b1 = 0;
          let b2 = 0;
          let lastOut = 0;
          for (let i = 0; i < bufferSize; i += 1) {
            const white = Math.random() * 2 - 1;
            if (brown) {
              lastOut = (lastOut + 0.02 * white) / 1.02;
              data[i] = lastOut * 2.5;
            } else {
              // Voss-style soft pink noise
              b0 = 0.99765 * b0 + white * 0.099046;
              b1 = 0.963 * b1 + white * 0.2965164;
              b2 = 0.57 * b2 + white * 1.0526913;
              data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.11;
            }
          }
        }
        return buffer;
      };

      if (ambience === 'rain') {
        const src = ctx.createBufferSource();
        src.buffer = makeNoiseBuffer(false);
        src.loop = true;

        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 1150;

        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 180;

        const subGain = ctx.createGain();
        subGain.gain.value = 0.55;
        src.connect(hp);
        hp.connect(lp);
        lp.connect(subGain);
        subGain.connect(master);
        src.start();
        cleanupFnsRef.current.push(() => src.stop());
      } else if (ambience === 'fireplace') {
        const src = ctx.createBufferSource();
        src.buffer = makeNoiseBuffer(true);
        src.loop = true;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 340;
        const g = ctx.createGain();
        g.gain.value = 0.7;
        src.connect(lp);
        lp.connect(g);
        g.connect(master);
        src.start();

        // Warm subtle hearth crackles
        const crackleTimer = window.setInterval(() => {
          if (Math.random() > 0.55) return;
          const popOsc = ctx.createBufferSource();
          const b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.025), ctx.sampleRate);
          const ch = b.getChannelData(0);
          for (let i = 0; i < ch.length; i += 1) {
            ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ch.length * 0.35));
          }
          popOsc.buffer = b;
          const bp = ctx.createBiquadFilter();
          bp.type = 'bandpass';
          bp.frequency.value = 1200 + Math.random() * 1400;
          const pg = ctx.createGain();
          pg.gain.value = 0.14 + Math.random() * 0.14;
          popOsc.connect(bp);
          bp.connect(pg);
          pg.connect(master);
          popOsc.start();
        }, 380);
        cleanupFnsRef.current.push(() => {
          window.clearInterval(crackleTimer);
          src.stop();
        });
      } else if (ambience === 'forest') {
        const src = ctx.createBufferSource();
        src.buffer = makeNoiseBuffer(false);
        src.loop = true;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 480;
        bp.Q.value = 0.85;
        const lfo = ctx.createOscillator();
        lfo.frequency.value = 0.12;
        const lfoGain = ctx.createGain();
        lfoGain.gain.value = 210;
        lfo.connect(lfoGain);
        lfoGain.connect(bp.frequency);
        const g = ctx.createGain();
        g.gain.value = 0.65;
        src.connect(bp);
        bp.connect(g);
        g.connect(master);
        src.start();
        lfo.start();
        cleanupFnsRef.current.push(() => {
          src.stop();
          lfo.stop();
        });
      } else if (ambience === 'lofi_grid') {
        // Warm Fmaj9 -> Cmaj7 chord breathing pad
        const freqs = [174.61, 220.0, 261.63, 329.63, 392.0];
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 620;
        const g = ctx.createGain();
        g.gain.value = 0.08;
        lp.connect(g);
        g.connect(master);

        const oscs = freqs.map((f, idx) => {
          const o = ctx.createOscillator();
          o.type = idx % 2 === 0 ? 'triangle' : 'sine';
          o.frequency.value = f;
          o.detune.value = (idx - 2) * 4;
          o.connect(lp);
          o.start();
          return o;
        });
        cleanupFnsRef.current.push(() => oscs.forEach((o) => o.stop()));
      } else if (ambience === 'deep_space') {
        const freqs = [55, 82.41, 110, 164.81];
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 340;
        const g = ctx.createGain();
        g.gain.value = 0.1;
        lp.connect(g);
        g.connect(master);
        const oscs = freqs.map((f, idx) => {
          const o = ctx.createOscillator();
          o.type = 'sine';
          o.frequency.value = f;
          o.detune.value = idx * 3 - 4;
          o.connect(lp);
          o.start();
          return o;
        });
        cleanupFnsRef.current.push(() => oscs.forEach((o) => o.stop()));
      } else if (ambience === 'lab_hum') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = 110;
        gain.gain.value = 0.06;
        osc.connect(gain);
        gain.connect(master);
        osc.start();
        cleanupFnsRef.current.push(() => osc.stop());
      }
    } catch {
      // ignore WebAudio restrictions
    }

    return stopSynth;
  }, [shouldPlaySynth, ambience]);

  const parsedMedia = ambience === 'url_stream' ? parseMediaEmbed(streamUrl) : null;

  const handleStopEarly = () => {
    setRunning(false);
    const mins = Math.max(1, Math.round(elapsedSeconds / 60));
    if (elapsedSeconds > 10) {
      recordCompletedBlock(elapsedSeconds, 'stopped_early');
      setLogMsg(`Ended peacefully at ${mins}m — saved to Focus History (zero penalty).`);
    } else {
      setLogMsg('Session reset cleanly — zero penalties.');
    }
    setElapsedSeconds(0);
    setSessionStartedAt(null);
  };

  const handleSaveCustomStation = (e: FormEvent) => {
    e.preventDefault();
    const parsed = parseMediaEmbed(streamUrl);
    if (!parsed) {
      setUrlError('Enter a valid https:// music, radio, podcast MP3, YouTube, or Spotify URL.');
      return;
    }
    setUrlError(null);
    onSaveAudioStation({
      title: streamTitle.trim() || 'Custom Audio / Podcast',
      url: streamUrl.trim(),
      kind: parsed.kind === 'embed' ? 'embed' : /\.mp3|podcast/i.test(streamUrl) ? 'podcast' : 'stream',
    });
  };

  const promptMission = completedMissionPromptId
    ? openMissions.find((m) => m.id === completedMissionPromptId)
    : undefined;

  const displaySeconds =
    targetSeconds !== null ? Math.max(0, targetSeconds - elapsedSeconds) : elapsedSeconds;
  const mm = String(Math.floor(displaySeconds / 60)).padStart(2, '0');
  const ss = String(displaySeconds % 60).padStart(2, '0');

  return (
    <div className="max-w-3xl mx-auto space-y-5">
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
            onClick={() => {
              setRunning((r) => {
                if (!r && !sessionStartedAt) setSessionStartedAt(new Date().toISOString());
                return !r;
              });
            }}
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
              Finish &amp; Log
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

      {/* Focus Audio Studio: Built-in Soundscapes + Web Radio & Custom Music/Podcast URL Player */}
      <div className={`${tokens.cardClass} p-5 space-y-4`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display font-bold text-base flex items-center gap-2">
            <Headphones className={`w-4 h-4 ${tokens.accentOrange}`} />
            Focus Audio Studio (Soundscapes · Web Radio · Music &amp; Podcast URLs)
          </h3>

          <div className="flex items-center gap-3">
            {ambience !== 'none' && ambience !== 'url_stream' && (
              <button
                type="button"
                onClick={() => setAudioPreviewPlaying((p) => !p)}
                className={`${tokens.secondaryButtonClass} px-2.5 py-1 text-xs flex items-center gap-1`}
              >
                {shouldPlaySynth ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                {shouldPlaySynth ? 'Mute Soundscape' : 'Preview Sound'}
              </button>
            )}
            <label className="flex items-center gap-1.5 text-[11px] font-mono">
              {volume === 0 ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={volume}
                onChange={(e) => setVolume(Number(e.target.value))}
                aria-label="Audio volume"
                className="w-20"
              />
            </label>
          </div>
        </div>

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
                  {m.emoji ? `${m.emoji} ` : ''}
                  {m.title}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 text-xs font-mono block">
            <span className="opacity-75">Audio Source</span>
            <select
              value={ambience}
              onChange={(e) => setAmbience(e.target.value as AmbienceType)}
              className={`${tokens.inputClass} w-full px-3 py-2 text-xs`}
            >
              <option value="rain">🌧 Warm Stereo Rainfall (Offline)</option>
              <option value="lofi_grid">🎹 Lo-Fi Warm Chord Pad (Offline)</option>
              <option value="fireplace">🔥 Cozy Fireplace &amp; Brown Noise (Offline)</option>
              <option value="forest">🌲 Forest Breeze (Offline)</option>
              <option value="deep_space">🪐 Deep Space Drone (Offline)</option>
              <option value="lab_hum">🎛 Low Lab Hum (Offline)</option>
              <option value="url_stream">🌐 Web Radio / Custom Music or Podcast URL</option>
              <option value="none">🔇 Silent</option>
            </select>
          </label>
        </div>

        {ambience === 'url_stream' && (
          <div className={`${tokens.mutedPanelClass} p-4 space-y-3`}>
            <div className="space-y-1.5">
              <div className="font-mono text-[10px] uppercase opacity-75 flex items-center gap-1.5">
                <Radio className="w-3.5 h-3.5" />
                Live Ad-Free Web Radio Presets
              </div>
              <div className="flex flex-wrap gap-1.5">
                {CURATED_WEB_STREAMS.map((st) => (
                  <button
                    key={st.url}
                    type="button"
                    onClick={() => {
                      setStreamUrl(st.url);
                      setStreamTitle(st.title);
                      setUrlError(null);
                    }}
                    title={st.subtitle}
                    className={
                      streamUrl === st.url
                        ? `${tokens.primaryButtonClass} px-2.5 py-1 text-[11px]`
                        : `${tokens.secondaryButtonClass} px-2.5 py-1 text-[11px]`
                    }
                  >
                    {st.title}
                  </button>
                ))}
              </div>
            </div>

            <form onSubmit={handleSaveCustomStation} className="space-y-2 pt-1 border-t border-current/10">
              <div className="font-mono text-[10px] uppercase opacity-75 flex items-center gap-1.5">
                <Link2 className="w-3.5 h-3.5" />
                Paste Music, Radio Stream (.mp3/.ogg), Podcast MP3, YouTube, or Spotify URL
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <input
                  type="text"
                  value={streamTitle}
                  onChange={(e) => setStreamTitle(e.target.value)}
                  placeholder="Label (e.g. Chill Podcast)"
                  className={`${tokens.inputClass} sm:col-span-4 px-2.5 py-1.5 text-xs`}
                />
                <input
                  type="url"
                  value={streamUrl}
                  onChange={(e) => setStreamUrl(e.target.value)}
                  placeholder="https://... (mp3 stream, podcast episode, YouTube or Spotify link)"
                  className={`${tokens.inputClass} sm:col-span-6 px-2.5 py-1.5 text-xs font-mono`}
                />
                <button
                  type="submit"
                  className={`${tokens.secondaryButtonClass} sm:col-span-2 px-2.5 py-1.5 text-xs flex items-center justify-center gap-1`}
                >
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  Save URL
                </button>
              </div>
              {urlError && <p className={`text-xs font-mono ${tokens.accentRed}`}>{urlError}</p>}
            </form>

            {savedStations.length > 0 && (
              <div className="space-y-1">
                <div className="font-mono text-[10px] uppercase opacity-70">
                  Saved Music &amp; Podcast URLs
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {savedStations.map((st) => (
                    <div key={st.id} className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setStreamUrl(st.url);
                          setStreamTitle(st.title);
                          setUrlError(null);
                        }}
                        className={
                          streamUrl === st.url
                            ? `${tokens.primaryButtonClass} px-2.5 py-1 text-[11px]`
                            : `${tokens.secondaryButtonClass} px-2.5 py-1 text-[11px]`
                        }
                      >
                        🎧 {st.title}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteAudioStation(st.id)}
                        aria-label={`Remove ${st.title}`}
                        className={`p-1 ${tokens.accentRed} opacity-70 hover:opacity-100`}
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Embedded or HTML5 Audio Player */}
            {parsedMedia?.kind === 'audio' && (
              <div className="space-y-1 pt-1">
                <div className="text-xs font-mono opacity-80">Now Loaded: {streamTitle}</div>
                <audio
                  ref={htmlAudioRef}
                  key={parsedMedia.src}
                  controls
                  preload="none"
                  src={parsedMedia.src}
                  onError={() =>
                    setUrlError(
                      'Stream could not load directly (check internet connection or verify URL is an audio stream / YouTube / Spotify link).',
                    )
                  }
                  className="w-full h-10"
                />
              </div>
            )}

            {parsedMedia?.kind === 'embed' && (
              <div className="space-y-1 pt-1">
                <div className="text-xs font-mono opacity-80">Embedded Player: {streamTitle}</div>
                <iframe
                  src={parsedMedia.src}
                  title={streamTitle || 'Embedded Focus Media'}
                  className="w-full h-48 rounded-lg border border-current/15"
                  allow="autoplay; clipboard-write; encrypted-media; picture-in-picture"
                  allowFullScreen
                />
              </div>
            )}
          </div>
        )}

        <label className="space-y-1 text-xs font-mono block">
          <span className="opacity-75">Session Notes</span>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Jot down thoughts, blockers, or next step..."
            className={`${tokens.inputClass} w-full px-3 py-2 text-sm`}
          />
        </label>
      </div>

      {/* Saved Focus Session History */}
      <div className={`${tokens.cardClass} p-5 space-y-3`}>
        <div className="flex items-center justify-between">
          <h3 className="font-display font-bold text-base flex items-center gap-2">
            <Clock className={`w-4 h-4 ${tokens.accentBlue}`} />
            Saved Focus History ({focusHistory.length})
          </h3>
        </div>
        {focusHistory.length === 0 ? (
          <p className={`text-xs ${tokens.textMuted}`}>
            Completed and logged focus sessions are saved here permanently with your notes and mission links.
          </p>
        ) : (
          <div className="space-y-2">
            {focusHistory.map((sess) => {
              const linked = sess.missionId
                ? missions.find((m) => m.id === sess.missionId)
                : undefined;
              const mins = Math.max(1, Math.round(sess.elapsedSeconds / 60));
              return (
                <div
                  key={sess.id}
                  className={`${tokens.mutedPanelClass} px-3.5 py-2.5 flex items-start justify-between gap-3 text-xs`}
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="font-display font-semibold">
                      {mins}m Focus ({sess.mode}){' '}
                      {linked ? `· ${linked.emoji || ''} ${linked.title}` : '· Free Deep Work'}
                    </div>
                    <div className={`font-mono text-[11px] ${tokens.textMuted}`}>
                      {sess.startedAt.slice(0, 16).replace('T', ' ')} · {sess.status} · audio:{' '}
                      {sess.streamTitle || sess.ambience}
                    </div>
                    {sess.notes && (
                      <div className={`text-xs italic ${tokens.textSecondary}`}>{sess.notes}</div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteFocusSession(sess.id)}
                    aria-label="Delete focus log"
                    className={`p-1 ${tokens.accentRed} opacity-70 hover:opacity-100 shrink-0`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
