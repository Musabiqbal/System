import { useId } from 'react';

export type HamsterMood =
  | 'idle'
  | 'thinking'
  | 'celebrating'
  | 'focus'
  | 'sleeping'
  | 'skeptical';

export type HamsterContextProp = 'command' | 'missions' | 'focus' | 'wallet' | 'progress' | 'ai';

export type HamsterActivity =
  | 'auto'
  | 'wheel_sprint'
  | 'code_desk'
  | 'espresso_sip'
  | 'audit_clipboard'
  | 'focus_zen'
  | 'celebrate_cheer';

interface HamsterMascotSvgProps {
  mood?: HamsterMood;
  contextProp?: HamsterContextProp;
  activity?: HamsterActivity;
  isSpeaking?: boolean;
  lookOffset?: { x: number; y: number };
  size?: number;
  accentHex?: string;
}

export function resolveEffectiveActivity(
  mood: HamsterMood,
  contextProp: HamsterContextProp,
  activity: HamsterActivity,
): Exclude<HamsterActivity, 'auto'> {
  if (activity !== 'auto') return activity;
  if (mood === 'celebrating') return 'celebrate_cheer';
  if (mood === 'focus' || contextProp === 'focus') return 'focus_zen';
  if (mood === 'skeptical' || contextProp === 'missions') return 'audit_clipboard';
  if (mood === 'thinking' || contextProp === 'ai') return 'code_desk';
  if (contextProp === 'progress') return 'wheel_sprint';
  return 'espresso_sip';
}

/**
 * MAX — Kinetic, Multi-Activity Animated Chief Systems Hamster.
 * Supports 6 live animated scenes:
 * - wheel_sprint: Neon spinning exercise wheel, scurrying paws & speed streaks
 * - code_desk: Glowing cyber mini-terminal & rapid typing paws
 * - espresso_sip: Warm animated espresso mug lift, steam curls & cozy eyes
 * - audit_clipboard: Glowing telemetry scanner beam & raised skeptical brow
 * - focus_zen: Glowing cyan Flow Headphones & concentric zen soundwaves
 * - celebrate_cheer: Joyful squash-stretch leap, waving paws & confetti burst
 * Plus cursor pupil tracking (`lookOffset`) and live speech cadence (`isSpeaking`).
 */
export function HamsterMascotSvg({
  mood = 'idle',
  contextProp = 'command',
  activity = 'auto',
  isSpeaking = false,
  lookOffset,
  size = 56,
  accentHex = '#0055FF',
}: HamsterMascotSvgProps) {
  const uid = useId().replace(/:/g, '');
  const resolved = resolveEffectiveActivity(mood, contextProp, activity);
  const isSleeping = mood === 'sleeping' && !isSpeaking && activity === 'auto';

  const px = Math.max(-2.1, Math.min(2.1, (lookOffset?.x ?? 0) * 2.1));
  const py = Math.max(-1.6, Math.min(1.6, (lookOffset?.y ?? 0) * 1.6));

  const bodyAnim = isSleeping
    ? ''
    : resolved === 'celebrate_cheer'
      ? 'animate-hero-jump'
      : isSpeaking
        ? 'animate-speak-nod'
        : resolved === 'wheel_sprint'
          ? 'animate-wheel-hop'
          : mood === 'skeptical'
            ? 'animate-head-tilt'
            : 'animate-hamster-breathe';

  return (
    <svg
      width={size}
      height={size}
      viewBox="-10 -6 116 106"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`${bodyAnim} transition-transform duration-300 hover:scale-105 select-none overflow-visible`}
      aria-label={`Max the AI Hamster (${isSpeaking ? 'speaking' : resolved})`}
    >
      <defs>
        <radialGradient id={`fur-${uid}`} cx="38%" cy="32%" r="68%">
          <stop offset="0%" stopColor="#FCE0B8" />
          <stop offset="65%" stopColor="#E6AE72" />
          <stop offset="100%" stopColor="#C47D3B" />
        </radialGradient>
        <radialGradient id={`belly-${uid}`} cx="50%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#FFFDF9" />
          <stop offset="100%" stopColor="#F5DFC6" />
        </radialGradient>
        <linearGradient id={`glasses-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.5" />
          <stop offset="100%" stopColor="#22D3EE" stopOpacity="0.14" />
        </linearGradient>
        <linearGradient id={`screen-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#0F172A" />
          <stop offset="100%" stopColor="#1E293B" />
        </linearGradient>
      </defs>

      {/* Wheel Sprint Backdrop: Rotating Telemetry Exercise Wheel */}
      {resolved === 'wheel_sprint' && !isSleeping && (
        <g>
          <path d="M22 86 L48 56 L74 86" stroke="#475569" strokeWidth="2.8" strokeLinecap="round" fill="none" />
          <g className="animate-wheel-spin">
            <circle cx="48" cy="52" r="40" stroke={accentHex} strokeWidth="3.2" strokeDasharray="10 4" opacity="0.85" />
            <circle cx="48" cy="52" r="35" stroke="#22D3EE" strokeWidth="1.5" opacity="0.55" />
            <line x1="48" y1="12" x2="48" y2="92" stroke="#64748B" strokeWidth="1.4" opacity="0.45" />
            <line x1="8" y1="52" x2="88" y2="52" stroke="#64748B" strokeWidth="1.4" opacity="0.45" />
            <line x1="20" y1="24" x2="76" y2="80" stroke="#F97316" strokeWidth="1.4" opacity="0.45" />
            <line x1="76" y1="24" x2="20" y2="80" stroke="#F97316" strokeWidth="1.4" opacity="0.45" />
            <circle cx="48" cy="12" r="3.2" fill="#F97316" />
            <circle cx="88" cy="52" r="3.2" fill="#22D3EE" />
          </g>
          {/* Speed wind dashes */}
          <line x1="-6" y1="36" x2="7" y2="36" stroke="#22D3EE" strokeWidth="2" strokeLinecap="round" className="animate-wind-1" />
          <line x1="-8" y1="52" x2="5" y2="52" stroke="#F97316" strokeWidth="2" strokeLinecap="round" className="animate-wind-2" />
        </g>
      )}

      {/* Focus Zen Backdrop: Concentric Flow Rings */}
      {resolved === 'focus_zen' && !isSleeping && (
        <g>
          <circle cx="48" cy="48" r="38" stroke="#22D3EE" strokeWidth="1.6" opacity="0.55" className="animate-zen-ring" />
          <circle cx="48" cy="48" r="44" stroke={accentHex} strokeWidth="1.2" strokeDasharray="4 4" opacity="0.45" className="animate-halo-spin" />
        </g>
      )}

      {/* Orbital Telemetry Ring when thinking or speaking */}
      {(mood === 'thinking' || isSpeaking) && resolved !== 'wheel_sprint' && (
        <g className="animate-halo-spin" opacity="0.85">
          <circle
            cx="48"
            cy="50"
            r="39"
            stroke={isSpeaking ? '#F97316' : '#22D3EE'}
            strokeWidth="1.7"
            strokeDasharray="6 5"
          />
          <circle cx="48" cy="11" r="2.6" fill="#22D3EE" />
          <circle cx="87" cy="50" r="2.2" fill="#F97316" />
        </g>
      )}

      {/* Ground Shadow */}
      <ellipse
        cx="48"
        cy="88"
        rx={resolved === 'celebrate_cheer' ? 19 : 25}
        ry={resolved === 'celebrate_cheer' ? 3.2 : 4.5}
        fill="rgba(15,23,42,0.22)"
      />

      {/* Fluffy Tail */}
      <circle cx="17" cy="69" r="5" fill="#F5DFC6" stroke="#1E293B" strokeWidth="1.8" />

      {/* Wiggling Ears with Shaded Inner Pinna */}
      <g className="animate-ear-left">
        <circle cx="24" cy="27" r="10" fill={`url(#fur-${uid})`} stroke="#1E293B" strokeWidth="2.2" />
        <circle cx="24.5" cy="27.5" r="5.2" fill="#F9A8D4" opacity="0.85" />
      </g>
      <g className="animate-ear-right">
        <circle cx="72" cy="27" r="10" fill={`url(#fur-${uid})`} stroke="#1E293B" strokeWidth="2.2" />
        <circle cx="71.5" cy="27.5" r="5.2" fill="#F9A8D4" opacity="0.85" />
      </g>

      {/* Crown Tuft & Telemetry Signal Antenna */}
      <path d="M44 21 Q47 15 51 20 Q53 16 55 22" fill="#E6AE72" stroke="#1E293B" strokeWidth="1.8" strokeLinecap="round" />
      <line x1="48" y1="18" x2="48" y2="10" stroke="#1E293B" strokeWidth="2" strokeLinecap="round" />
      <circle
        cx="48"
        cy="8.5"
        r={mood === 'thinking' || isSpeaking || resolved === 'wheel_sprint' ? 4.3 : 3.1}
        fill={
          mood === 'skeptical'
            ? '#F97316'
            : resolved === 'focus_zen' || mood === 'thinking'
              ? '#22D3EE'
              : isSpeaking
                ? '#F97316'
                : accentHex
        }
        stroke="#1E293B"
        strokeWidth="1.5"
      />

      {/* Plump Organic Hamster Silhouette */}
      <path
        d="M21 50 C19 31, 30 21, 48 21 C66 21, 77 31, 75 50 C77 67, 67 79, 48 79 C29 79, 19 67, 21 50 Z"
        fill={`url(#fur-${uid})`}
        stroke="#1E293B"
        strokeWidth="2.4"
      />

      {/* Belly & Chubby Cheeks */}
      <ellipse cx="48" cy="63" rx="19" ry="14" fill={`url(#belly-${uid})`} />
      <ellipse cx="42" cy="48.5" rx="9" ry="7.2" fill="#FFF9F0" />
      <ellipse cx="54" cy="48.5" rx="9" ry="7.2" fill="#FFF9F0" />

      {/* Collar & Diamond Core */}
      <path d="M28 57 Q48 63.5 68 57" stroke={accentHex} strokeWidth="3.6" strokeLinecap="round" fill="none" />
      <rect
        x="44"
        y="58"
        width="8"
        height="8"
        rx="2"
        transform="rotate(45 48 62)"
        fill={isSpeaking || resolved === 'celebrate_cheer' ? '#F97316' : '#22D3EE'}
        stroke="#1E293B"
        strokeWidth="1.5"
      />

      {/* Rosy Cheek Blush (Brighter when sipping coffee or cheering) */}
      <ellipse
        cx="28"
        cy="47"
        rx="5.4"
        ry="3.4"
        fill="#FB7185"
        opacity={resolved === 'espresso_sip' || resolved === 'celebrate_cheer' ? 0.65 : 0.45}
      />
      <ellipse
        cx="68"
        cy="47"
        rx="5.4"
        ry="3.4"
        fill="#FB7185"
        opacity={resolved === 'espresso_sip' || resolved === 'celebrate_cheer' ? 0.65 : 0.45}
      />

      {/* Glowing Cyan Focus Headphones */}
      {resolved === 'focus_zen' && !isSleeping && (
        <g>
          <path d="M20 40 C19 16, 77 16, 76 40" stroke="#0F172A" strokeWidth="3.5" fill="none" strokeLinecap="round" />
          <path d="M21 39 C20 17, 76 17, 75 39" stroke="#22D3EE" strokeWidth="1.8" fill="none" strokeLinecap="round" />
          <rect x="14.5" y="34" width="7" height="14" rx="3.2" fill="#0F172A" stroke="#22D3EE" strokeWidth="1.6" />
          <rect x="74.5" y="34" width="7" height="14" rx="3.2" fill="#0F172A" stroke="#22D3EE" strokeWidth="1.6" />
        </g>
      )}

      {/* Expressive Eyebrows */}
      {resolved === 'audit_clipboard' || mood === 'skeptical' ? (
        <>
          <path d="M31 32 Q36 27 41 32" stroke="#1E293B" strokeWidth="2.3" strokeLinecap="round" />
          <line x1="55" y1="34" x2="65" y2="33.5" stroke="#1E293B" strokeWidth="2.3" strokeLinecap="round" />
        </>
      ) : isSleeping ? (
        <>
          <line x1="32" y1="35" x2="40" y2="36" stroke="#475569" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="56" y1="36" x2="64" y2="35" stroke="#475569" strokeWidth="1.8" strokeLinecap="round" />
        </>
      ) : (
        <>
          <path d="M32 33 Q36.5 31 41 33" stroke="#1E293B" strokeWidth="1.9" strokeLinecap="round" />
          <path d="M55 33 Q59.5 31 64 33" stroke="#1E293B" strokeWidth="1.9" strokeLinecap="round" />
        </>
      )}

      {/* Eyes with Cursor Pupil Tracking (`lookOffset`) & Scene Expressions */}
      {isSleeping ? (
        <>
          <path d="M32 41 Q36.5 44.5 41 41" stroke="#1E293B" strokeWidth="2.3" strokeLinecap="round" />
          <path d="M55 41 Q59.5 44.5 64 41" stroke="#1E293B" strokeWidth="2.3" strokeLinecap="round" />
        </>
      ) : resolved === 'celebrate_cheer' || resolved === 'espresso_sip' ? (
        <>
          <path d="M32 42 Q36.5 36.2 41 42" stroke="#1E293B" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M55 42 Q59.5 36.2 64 42" stroke="#1E293B" strokeWidth="2.4" strokeLinecap="round" />
        </>
      ) : (
        <g className="animate-hamster-blink">
          <circle cx="36.5" cy="40.5" r="4.4" fill="#0F172A" />
          <circle cx="59.5" cy="40.5" r="4.4" fill="#0F172A" />
          <g
            transform={lookOffset ? `translate(${px.toFixed(2)}, ${py.toFixed(2)})` : undefined}
            className={lookOffset ? undefined : 'animate-pupil-glance'}
          >
            <circle cx="35.3" cy="39" r="1.55" fill="#FFFFFF" />
            <circle cx="37.8" cy="41.8" r="0.75" fill="#FFFFFF" opacity="0.85" />
            <circle cx="58.3" cy="39" r="1.55" fill="#FFFFFF" />
            <circle cx="60.8" cy="41.8" r="0.75" fill="#FFFFFF" opacity="0.85" />
          </g>
        </g>
      )}

      {/* Tortoiseshell Reading Glasses with Glint */}
      {!isSleeping && (
        <g>
          <circle cx="36.5" cy="40.5" r="8.2" fill={`url(#glasses-${uid})`} stroke="#3F2E21" strokeWidth="2.1" />
          <circle cx="59.5" cy="40.5" r="8.2" fill={`url(#glasses-${uid})`} stroke="#3F2E21" strokeWidth="2.1" />
          <path d="M44.7 40.5 Q48 38.5 51.3 40.5" stroke="#3F2E21" strokeWidth="2.1" fill="none" />
          <path d="M31 36 L34 33" stroke="#FFFFFF" strokeWidth="1.2" strokeLinecap="round" opacity="0.65" />
          <path d="M54 36 L57 33" stroke="#FFFFFF" strokeWidth="1.2" strokeLinecap="round" opacity="0.65" />
        </g>
      )}

      {/* Pink Nose & Dynamic Mouth */}
      <ellipse cx="48" cy="45.5" rx="2.7" ry="1.9" fill="#FB7185" />
      {isSpeaking ? (
        <g className="animate-mouth-talk">
          <ellipse cx="48" cy="50.5" rx="4.5" ry="3.4" fill="#9F1239" stroke="#1E293B" strokeWidth="1.5" />
          <ellipse cx="48" cy="52" rx="2.4" ry="1.3" fill="#FDA4AF" />
        </g>
      ) : resolved === 'audit_clipboard' ? (
        <path d="M43.5 49.5 L52.5 48" stroke="#1E293B" strokeWidth="2" strokeLinecap="round" />
      ) : (
        <path
          d={
            resolved === 'celebrate_cheer'
              ? 'M42.5 48 Q48 54 53.5 48'
              : 'M43.5 48.5 Q48 51.5 52.5 48.5'
          }
          stroke="#1E293B"
          strokeWidth="1.9"
          strokeLinecap="round"
          fill="none"
        />
      )}

      {/* Whiskers */}
      <line x1="19" y1="45" x2="27" y2="46" stroke="#64748B" strokeWidth="1.3" strokeLinecap="round" />
      <line x1="18" y1="49" x2="27" y2="48.5" stroke="#64748B" strokeWidth="1.3" strokeLinecap="round" />
      <line x1="69" y1="46" x2="77" y2="45" stroke="#64748B" strokeWidth="1.3" strokeLinecap="round" />
      <line x1="69" y1="48.5" x2="78" y2="49" stroke="#64748B" strokeWidth="1.3" strokeLinecap="round" />

      {/* Paws — Animated Per Active Activity! */}
      {resolved === 'celebrate_cheer' ? (
        <>
          <ellipse cx="26" cy="55" rx="4.8" ry="3.5" fill="#E6AE72" stroke="#1E293B" strokeWidth="1.8" className="animate-cheer-l" />
          <ellipse cx="70" cy="55" rx="4.8" ry="3.5" fill="#E6AE72" stroke="#1E293B" strokeWidth="1.8" className="animate-cheer-r" />
        </>
      ) : resolved === 'wheel_sprint' ? (
        <>
          <ellipse cx="36" cy="75" rx="5.2" ry="3.4" fill="#E6AE72" stroke="#1E293B" strokeWidth="1.8" className="animate-scurry-l" />
          <ellipse cx="60" cy="75" rx="5.2" ry="3.4" fill="#E6AE72" stroke="#1E293B" strokeWidth="1.8" className="animate-scurry-r" />
        </>
      ) : resolved === 'code_desk' ? (
        <>
          <ellipse cx="37" cy="69" rx="4.8" ry="3.2" fill="#E6AE72" stroke="#1E293B" strokeWidth="1.8" className="animate-type-l" />
          <ellipse cx="59" cy="69" rx="4.8" ry="3.2" fill="#E6AE72" stroke="#1E293B" strokeWidth="1.8" className="animate-type-r" />
        </>
      ) : (
        <>
          <ellipse cx="35" cy="69" rx="4.8" ry="3.4" fill="#E6AE72" stroke="#1E293B" strokeWidth="1.8" className="animate-paw-tap" />
          <ellipse cx="61" cy="69" rx="4.8" ry="3.4" fill="#E6AE72" stroke="#1E293B" strokeWidth="1.8" />
        </>
      )}

      {/* Scene Prop 1: Glowing Cyber Mini-Terminal (`code_desk`) */}
      {resolved === 'code_desk' && !isSleeping && (
        <g>
          <rect x="33" y="65" width="30" height="17" rx="2.5" fill={`url(#screen-${uid})`} stroke="#22D3EE" strokeWidth="1.6" />
          <line x1="37" y1="70" x2="49" y2="70" stroke="#22D3EE" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="37" y1="74" x2="57" y2="74" stroke="#F97316" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="37" y1="78" x2="45" y2="78" stroke="#38BDF8" strokeWidth="1.5" strokeLinecap="round" />
        </g>
      )}

      {/* Scene Prop 2: Animated Espresso Mug (`espresso_sip`) */}
      {(resolved === 'espresso_sip' || (resolved === 'focus_zen' && !isSleeping)) && !isSleeping && (
        <g className={resolved === 'espresso_sip' ? 'animate-sip-raise' : ''}>
          <rect x="68" y="58" width="12" height="12" rx="2.5" fill="#FFFFFF" stroke="#1E293B" strokeWidth="1.8" />
          <path d="M80 61 C84 61 84 67 80 67" stroke="#1E293B" strokeWidth="1.7" fill="none" />
          <rect x="70" y="59.5" width="8" height="2" rx="1" fill="#78350F" />
          <path d="M72 55 Q70.5 51.5 72.5 49" stroke="#94A3B8" strokeWidth="1.4" strokeLinecap="round" className="animate-steam-1" />
          <path d="M76 55 Q74.5 51.5 76.5 49" stroke="#94A3B8" strokeWidth="1.4" strokeLinecap="round" className="animate-steam-2" />
        </g>
      )}

      {/* Scene Prop 3: Telemetry Clipboard with Animated Scan Beam (`audit_clipboard`) */}
      {resolved === 'audit_clipboard' && !isSleeping && (
        <g>
          <rect x="67" y="54" width="14" height="18" rx="2.2" fill="#FFFFFF" stroke="#1E293B" strokeWidth="1.8" />
          <rect x="70" y="52" width="8" height="3" rx="1" fill="#F97316" stroke="#1E293B" strokeWidth="1.2" />
          <line x1="70" y1="60" x2="78" y2="60" stroke={accentHex} strokeWidth="1.6" />
          <line x1="70" y1="64" x2="78" y2="64" stroke="#94A3B8" strokeWidth="1.6" />
          <line x1="70" y1="68" x2="76" y2="68" stroke="#94A3B8" strokeWidth="1.6" />
          <line x1="68" y1="57" x2="80" y2="57" stroke="#22D3EE" strokeWidth="1.7" className="animate-scan-sweep" />
        </g>
      )}

      {/* Scene Prop 4: Confetti Burst (`celebrate_cheer`) */}
      {resolved === 'celebrate_cheer' && (
        <g>
          <path d="M10 22 L12 16 L14 22 L20 24 L14 26 L12 32 L10 26 L4 24 Z" fill="#F97316" className="animate-confetti-1" />
          <circle cx="84" cy="18" r="3" fill="#22D3EE" className="animate-confetti-2" />
          <rect x="20" y="7" width="5" height="5" rx="1" fill={accentHex} className="animate-confetti-3" />
          <path d="M77 32 L78.5 28 L80 32 L84 33.5 L80 35 L78.5 39 L77 35 L73 33.5 Z" fill="#FBBF24" className="animate-confetti-2" />
        </g>
      )}

      {/* Wallet Coin Badge when on Wallet */}
      {contextProp === 'wallet' && activity === 'auto' && !isSleeping && resolved !== 'celebrate_cheer' && (
        <g>
          <circle cx="16" cy="54" r="6.8" fill="#FBBF24" stroke="#1E293B" strokeWidth="1.8" />
          <text x="13" y="57.2" fontSize="8.5" fontWeight="bold" fill="#1E293B">
            ₹
          </text>
        </g>
      )}

      {/* Speaking Audio Equalizer Bars */}
      {isSpeaking && (
        <g>
          <rect x="85" y="34" width="2.8" height="10" rx="1.4" fill="#22D3EE" className="animate-wave-1" />
          <rect x="89.5" y="30" width="2.8" height="18" rx="1.4" fill="#F97316" className="animate-wave-2" />
          <rect x="94" y="35" width="2.8" height="8" rx="1.4" fill={accentHex} className="animate-wave-3" />
        </g>
      )}

      {/* Sleeping Zzz */}
      {isSleeping && (
        <text
          x="65"
          y="18"
          fill={accentHex}
          fontSize="11"
          fontWeight="bold"
          fontFamily="JetBrains Mono, monospace"
          className="animate-zzz"
        >
          Zzz
        </text>
      )}
    </svg>
  );
}
