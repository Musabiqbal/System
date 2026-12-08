import type { VisualDirectionId } from '../domain';

export interface DirectionTokens {
  id: VisualDirectionId;
  name: string;
  codename: string;
  tagline: string;
  canvasClass: string;
  isDark: boolean;
  topBarClass: string;
  railClass: string;
  cardClass: string;
  cardElevatedClass: string;
  mutedPanelClass: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accentBlue: string;
  accentCyan: string;
  accentOrange: string;
  accentRed: string;
  primaryButtonClass: string;
  secondaryButtonClass: string;
  badgeClass: string;
  tagBlueClass: string;
  tagOrangeClass: string;
  tagCyanClass: string;
  tagRedClass: string;
  inputClass: string;
  chartStrokePrimary: string;
  chartStrokeSecondary: string;
  chartFill: string;
}

export const VISUAL_DIRECTIONS: Record<VisualDirectionId, DirectionTokens> = {
  workshop_blueprint: {
    id: 'workshop_blueprint',
    name: 'Workshop Blueprint',
    codename: 'DIR-A // DRAFTING_VELLUM',
    tagline: 'Engineering drafting paper, cobalt schematic lines, orange stamps.',
    canvasClass: 'bg-blueprint-grid text-slate-900',
    isDark: false,
    topBarClass: 'bg-white/90 backdrop-blur border-b border-blue-600/20 text-slate-900',
    railClass: 'bg-white/85 backdrop-blur border-r border-blue-600/20 text-slate-800',
    cardClass:
      'bg-white/95 border border-blue-600/20 rounded-xl shadow-sm',
    cardElevatedClass:
      'bg-white border border-blue-600/45 rounded-xl shadow-[0_6px_20px_rgba(0,85,255,0.08)]',
    mutedPanelClass: 'bg-blue-50/55 border border-blue-500/20 rounded-lg',
    textPrimary: 'text-slate-900',
    textSecondary: 'text-slate-700',
    textMuted: 'text-slate-500',
    accentBlue: 'text-blue-600',
    accentCyan: 'text-cyan-600',
    accentOrange: 'text-orange-600',
    accentRed: 'text-red-600',
    primaryButtonClass:
      'bg-blue-600 hover:bg-blue-700 text-white font-mono text-xs uppercase tracking-wider rounded-lg transition',
    secondaryButtonClass:
      'bg-white hover:bg-blue-50 text-blue-700 font-mono text-xs uppercase tracking-wider rounded-lg border border-blue-600/30 transition',
    badgeClass: 'font-mono text-[11px] uppercase tracking-wider px-2 py-0.5 rounded-md border',
    tagBlueClass: 'bg-blue-50 text-blue-700 border-blue-200',
    tagOrangeClass: 'bg-orange-50 text-orange-700 border-orange-200',
    tagCyanClass: 'bg-cyan-50 text-cyan-700 border-cyan-200',
    tagRedClass: 'bg-red-50 text-red-700 border-red-200',
    inputClass:
      'bg-white border border-blue-600/25 focus:border-blue-600 focus:outline-none rounded-lg text-slate-900 placeholder:text-slate-400',
    chartStrokePrimary: '#0055FF',
    chartStrokeSecondary: '#FF5C1A',
    chartFill: 'rgba(0, 85, 255, 0.14)',
  },

  cyan_lab_noir: {
    id: 'cyan_lab_noir',
    name: 'Cyan Lab Noir',
    codename: 'DIR-B // OSCILLOSCOPE_DESK',
    tagline: 'Matte obsidian lab bench, oscilloscope cyan traces, phosphor orange telemetry.',
    canvasClass: 'bg-lab-noir-grid text-slate-100',
    isDark: true,
    topBarClass: 'bg-[#0E131C]/90 backdrop-blur border-b border-cyan-400/15 text-slate-100',
    railClass: 'bg-[#0D1119]/90 backdrop-blur border-r border-cyan-400/15 text-slate-200',
    cardClass:
      'bg-[#121823]/90 backdrop-blur border border-cyan-400/20 rounded-xl shadow-lg',
    cardElevatedClass:
      'bg-[#151D2B]/95 border border-cyan-400/40 rounded-xl shadow-[0_0_24px_rgba(34,211,238,0.1)]',
    mutedPanelClass: 'bg-[#0A0E15]/75 border border-slate-700/60 rounded-lg',
    textPrimary: 'text-slate-100',
    textSecondary: 'text-slate-300',
    textMuted: 'text-slate-400',
    accentBlue: 'text-blue-400',
    accentCyan: 'text-cyan-300',
    accentOrange: 'text-orange-400',
    accentRed: 'text-rose-400',
    primaryButtonClass:
      'bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-mono font-semibold text-xs uppercase tracking-wider rounded-lg transition',
    secondaryButtonClass:
      'bg-slate-900/90 hover:bg-slate-800 text-cyan-300 font-mono text-xs uppercase tracking-wider rounded-lg border border-cyan-400/25 transition',
    badgeClass: 'font-mono text-[11px] uppercase tracking-wider px-2 py-0.5 rounded-md border',
    tagBlueClass: 'bg-blue-500/15 text-blue-300 border-blue-400/30',
    tagOrangeClass: 'bg-orange-500/15 text-orange-300 border-orange-400/30',
    tagCyanClass: 'bg-cyan-500/15 text-cyan-300 border-cyan-400/30',
    tagRedClass: 'bg-rose-500/15 text-rose-300 border-rose-400/30',
    inputClass:
      'bg-[#0A0E15] border border-cyan-400/25 focus:border-cyan-300 focus:outline-none rounded-lg text-slate-100 placeholder:text-slate-500',
    chartStrokePrimary: '#22D3EE',
    chartStrokeSecondary: '#FB923C',
    chartFill: 'rgba(34, 211, 238, 0.16)',
  },

  zine_collage_tech: {
    id: 'zine_collage_tech',
    name: 'Inventive Field Zine',
    codename: 'DIR-C // RISOGRAPH_NOTEBOOK',
    tagline: 'Archival notebook paper, bold ink hard-shadows, electric blue & vermilion.',
    canvasClass: 'bg-zine-paper text-stone-950',
    isDark: false,
    topBarClass: 'bg-[#FAF5EA]/95 border-b-2 border-stone-900 text-stone-950',
    railClass: 'bg-[#F5EFE2]/95 border-r-2 border-stone-900 text-stone-900',
    cardClass:
      'bg-[#FFFDF8] border-2 border-stone-900 rounded-lg shadow-[3px_3px_0_#111318]',
    cardElevatedClass:
      'bg-[#FFFDF8] border-2 border-stone-900 rounded-lg shadow-[5px_5px_0_#0047FF]',
    mutedPanelClass: 'bg-[#F2EAD8]/80 border border-stone-800/40 rounded-md',
    textPrimary: 'text-stone-950',
    textSecondary: 'text-stone-800',
    textMuted: 'text-stone-600',
    accentBlue: 'text-[#0047FF]',
    accentCyan: 'text-cyan-700',
    accentOrange: 'text-[#FF4D00]',
    accentRed: 'text-rose-600',
    primaryButtonClass:
      'bg-[#FF4D00] hover:bg-[#e54500] text-white font-display font-bold text-xs uppercase tracking-wider rounded-md border-2 border-stone-900 shadow-[2px_2px_0_#111318] transition',
    secondaryButtonClass:
      'bg-[#FFFDF8] hover:bg-[#F2EAD8] text-stone-900 font-display font-bold text-xs uppercase tracking-wider rounded-md border-2 border-stone-900 transition',
    badgeClass: 'font-mono font-semibold text-[11px] uppercase tracking-wider px-2 py-0.5 rounded-sm border',
    tagBlueClass: 'bg-[#E3ECFF] text-[#0047FF] border-stone-900/60',
    tagOrangeClass: 'bg-[#FFE5D9] text-[#C93800] border-stone-900/60',
    tagCyanClass: 'bg-[#D9F8FC] text-cyan-900 border-stone-900/60',
    tagRedClass: 'bg-rose-100 text-rose-800 border-stone-900/60',
    inputClass:
      'bg-white border-2 border-stone-900 focus:border-[#0047FF] focus:outline-none rounded-md text-stone-950 placeholder:text-stone-500',
    chartStrokePrimary: '#0047FF',
    chartStrokeSecondary: '#FF4D00',
    chartFill: 'rgba(0, 71, 255, 0.16)',
  },

  solaris_sketchpad: {
    id: 'solaris_sketchpad',
    name: 'Solaris Sketchpad',
    codename: 'DIR-D // AMBER_CALIPER',
    tagline: 'Warm sunlit studio vellum, terracotta ink, and electric cyan calipers.',
    canvasClass: 'bg-solaris-vellum text-stone-900',
    isDark: false,
    topBarClass: 'bg-[#FFF8ED]/90 backdrop-blur border-b border-orange-500/25 text-stone-900',
    railClass: 'bg-[#FDF3E3]/90 backdrop-blur border-r border-orange-500/20 text-stone-800',
    cardClass: 'bg-white/90 border border-orange-500/25 rounded-2xl shadow-sm',
    cardElevatedClass:
      'bg-white border border-orange-500/50 rounded-2xl shadow-[0_8px_24px_rgba(234,88,12,0.1)]',
    mutedPanelClass: 'bg-orange-50/70 border border-orange-400/25 rounded-xl',
    textPrimary: 'text-stone-900',
    textSecondary: 'text-stone-700',
    textMuted: 'text-stone-500',
    accentBlue: 'text-sky-600',
    accentCyan: 'text-cyan-600',
    accentOrange: 'text-orange-600',
    accentRed: 'text-rose-600',
    primaryButtonClass:
      'bg-orange-600 hover:bg-orange-700 text-white font-mono text-xs uppercase tracking-wider rounded-xl transition',
    secondaryButtonClass:
      'bg-white hover:bg-orange-50 text-orange-700 font-mono text-xs uppercase tracking-wider rounded-xl border border-orange-400/40 transition',
    badgeClass: 'font-mono text-[11px] uppercase tracking-wider px-2 py-0.5 rounded-full border',
    tagBlueClass: 'bg-sky-50 text-sky-700 border-sky-200',
    tagOrangeClass: 'bg-orange-50 text-orange-700 border-orange-200',
    tagCyanClass: 'bg-cyan-50 text-cyan-700 border-cyan-200',
    tagRedClass: 'bg-rose-50 text-rose-700 border-rose-200',
    inputClass:
      'bg-white border border-orange-400/35 focus:border-orange-600 focus:outline-none rounded-xl text-stone-900 placeholder:text-stone-400',
    chartStrokePrimary: '#EA580C',
    chartStrokeSecondary: '#0284C7',
    chartFill: 'rgba(234, 88, 12, 0.14)',
  },

  midnight_circuit: {
    id: 'midnight_circuit',
    name: 'Midnight Circuit',
    codename: 'DIR-E // COPPER_PCB',
    tagline: 'Carbon PCB substrate, copper-orange signal paths, ice-cyan silkscreen.',
    canvasClass: 'bg-midnight-circuit text-zinc-100',
    isDark: true,
    topBarClass: 'bg-[#0B0E14]/90 backdrop-blur border-b border-orange-500/20 text-zinc-100',
    railClass: 'bg-[#090B10]/90 backdrop-blur border-r border-orange-500/15 text-zinc-200',
    cardClass: 'bg-[#121620]/90 border border-orange-500/20 rounded-xl shadow-lg',
    cardElevatedClass:
      'bg-[#161B28]/95 border border-orange-500/45 rounded-xl shadow-[0_0_24px_rgba(249,115,22,0.12)]',
    mutedPanelClass: 'bg-[#0A0C12]/80 border border-zinc-700/60 rounded-lg',
    textPrimary: 'text-zinc-100',
    textSecondary: 'text-zinc-300',
    textMuted: 'text-zinc-400',
    accentBlue: 'text-sky-400',
    accentCyan: 'text-cyan-300',
    accentOrange: 'text-orange-400',
    accentRed: 'text-rose-400',
    primaryButtonClass:
      'bg-orange-500 hover:bg-orange-400 text-zinc-950 font-mono font-semibold text-xs uppercase tracking-wider rounded-lg transition',
    secondaryButtonClass:
      'bg-zinc-900 hover:bg-zinc-800 text-orange-300 font-mono text-xs uppercase tracking-wider rounded-lg border border-orange-500/30 transition',
    badgeClass: 'font-mono text-[11px] uppercase tracking-wider px-2 py-0.5 rounded-md border',
    tagBlueClass: 'bg-sky-500/15 text-sky-300 border-sky-400/30',
    tagOrangeClass: 'bg-orange-500/15 text-orange-300 border-orange-400/35',
    tagCyanClass: 'bg-cyan-500/15 text-cyan-300 border-cyan-400/30',
    tagRedClass: 'bg-rose-500/15 text-rose-300 border-rose-400/30',
    inputClass:
      'bg-[#0A0C12] border border-orange-500/30 focus:border-orange-400 focus:outline-none rounded-lg text-zinc-100 placeholder:text-zinc-500',
    chartStrokePrimary: '#F97316',
    chartStrokeSecondary: '#22D3EE',
    chartFill: 'rgba(249, 115, 22, 0.16)',
  },
};
