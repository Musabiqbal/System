import { GoogleGenAI } from '@google/genai';
import { isWithinQuietHours, type QuietHoursConfig } from '../domain';
import { loadAiProviderConfig } from './aiProviderEngine';

export type VoiceEngineMode = 'edge_neural' | 'gemini_tts' | 'openai_tts' | 'browser_neural';

export interface EdgeNeuralVoiceOption {
  id: string;
  label: string;
}

export const EDGE_NEURAL_VOICES: EdgeNeuralVoiceOption[] = [
  { id: 'en-US-AndrewMultilingualNeural', label: 'Andrew (Warm, Calm, Grounded — Recommended)' },
  { id: 'en-US-BrianNeural', label: 'Brian (Natural, Thoughtful)' },
  { id: 'en-GB-RyanNeural', label: 'Ryan (Dry British Wit)' },
  { id: 'en-US-GuyNeural', label: 'Guy (Casual Studio)' },
  { id: 'en-US-JennyNeural', label: 'Jenny (Clear & Natural)' },
];

export interface VoiceConfig {
  enabled: boolean;
  mode: VoiceEngineMode;
  edgeVoiceId: string;
  browserVoiceName: string;
  rate: number;
  pitch: number;
  openaiVoice: 'onyx' | 'ash' | 'alloy' | 'echo';
}

const VOICE_STORAGE_KEY = 'system_max_voice_config_v2';

let activeAudioElement: HTMLAudioElement | null = null;
let activeObjectUrl: string | null = null;
let activeSpeakSessionId = 0;

export function loadVoiceConfig(): VoiceConfig {
  const defaults: VoiceConfig = {
    enabled: true,
    mode: 'edge_neural',
    edgeVoiceId: 'en-US-AndrewMultilingualNeural',
    browserVoiceName: '',
    rate: 1.0,
    pitch: 0.98,
    openaiVoice: 'onyx',
  };
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.localStorage.getItem(VOICE_STORAGE_KEY);
    if (!raw) return defaults;
    return { ...defaults, ...(JSON.parse(raw) as Partial<VoiceConfig>) };
  } catch {
    return defaults;
  }
}

export function saveVoiceConfig(cfg: VoiceConfig): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(VOICE_STORAGE_KEY, JSON.stringify(cfg));
}

export interface MaxSpeakOptions {
  quietHours?: QuietHoursConfig;
  forceSpeak?: boolean;
  onStart?: () => void;
  onEnd?: () => void;
}

export function isSpeechOutputSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function isVoiceInputSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as {
    SpeechRecognition?: unknown;
    webkitSpeechRecognition?: unknown;
  };
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export function listRankedBrowserVoices(): SpeechSynthesisVoice[] {
  if (!isSpeechOutputSupported()) return [];
  const voices = window.speechSynthesis.getVoices().filter((v) => v.lang.startsWith('en'));

  const score = (v: SpeechSynthesisVoice): number => {
    const name = v.name.toLowerCase();
    let s = 0;
    if (name.includes('natural') || name.includes('neural') || name.includes('online')) s += 100;
    if (name.includes('google')) s += 70;
    if (/(andrew|brian|guy|ryan|christopher|steffan|eric|daniel|george)/.test(name)) s += 35;
    if (/(david|zira|mark|hazel|susan)/.test(name) && !name.includes('online')) s -= 60;
    if (!v.localService) s += 20;
    return s;
  };

  return [...voices].sort((a, b) => score(b) - score(a));
}

function cleanupAudioOnly(): void {
  if (activeAudioElement) {
    // Detach handlers BEFORE resetting src so clearing src never fires onerror!
    activeAudioElement.onplay = null;
    activeAudioElement.onended = null;
    activeAudioElement.onerror = null;
    activeAudioElement.pause();
    activeAudioElement.removeAttribute('src');
    activeAudioElement.load();
    activeAudioElement = null;
  }
  if (activeObjectUrl) {
    URL.revokeObjectURL(activeObjectUrl);
    activeObjectUrl = null;
  }
}

export function stopMaxSpeaking(): void {
  activeSpeakSessionId += 1;
  cleanupAudioOnly();
  if (isSpeechOutputSupported()) {
    window.speechSynthesis.cancel();
  }
}

async function tryEdgeNeuralTts(text: string, cfg: VoiceConfig): Promise<string | null> {
  try {
    const res = await fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text,
        voice: cfg.edgeVoiceId,
        rate: cfg.rate,
        pitch: cfg.pitch,
      }),
    });
    if (!res.ok) return null;
    const blob = await res.blob();
    if (blob.size < 100) return null;
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}

async function tryGeminiNeuralTts(text: string): Promise<string | null> {
  const aiCfg = loadAiProviderConfig();
  if (!aiCfg.geminiApiKey.trim()) return null;
  try {
    const client = new GoogleGenAI({ apiKey: aiCfg.geminiApiKey.trim() });
    const interaction = await client.interactions.create({
      model: 'gemini-3.8-flash-lite-tts',
      input: `Speak calmly, naturally, and thoughtfully with subtle dry warmth: ${text}`,
    });
    const audio = interaction.output_audio;
    if (!audio?.data) return null;
    const mime = audio.mime_type || 'audio/wav';
    return `data:${mime};base64,${audio.data}`;
  } catch {
    return null;
  }
}

async function tryOpenAiNeuralTts(
  text: string,
  voice: VoiceConfig['openaiVoice'],
): Promise<string | null> {
  const aiCfg = loadAiProviderConfig();
  if (!aiCfg.customApiKey.trim()) return null;
  try {
    const base = aiCfg.customBaseUrl.replace(/\/$/, '');
    const res = await fetch(`${base}/audio/speech`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${aiCfg.customApiKey.trim()}`,
      },
      body: JSON.stringify({
        model: 'tts-1',
        voice,
        input: text,
      }),
    });
    if (!res.ok) return null;
    const blob = await res.blob();
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}

function speakWithBrowserNeural(
  text: string,
  cfg: VoiceConfig,
  sessionId: number,
  options: MaxSpeakOptions,
): boolean {
  if (sessionId !== activeSpeakSessionId || !isSpeechOutputSupported()) {
    options.onEnd?.();
    return false;
  }

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = cfg.rate;
    utterance.pitch = cfg.pitch;
    utterance.volume = 0.95;

    const ranked = listRankedBrowserVoices();
    const chosen =
      (cfg.browserVoiceName
        ? ranked.find((v) => v.name === cfg.browserVoiceName)
        : undefined) ?? ranked[0];

    if (chosen) utterance.voice = chosen;

    utterance.onstart = () => {
      if (sessionId === activeSpeakSessionId) options.onStart?.();
    };
    utterance.onend = () => {
      if (sessionId === activeSpeakSessionId) options.onEnd?.();
    };
    utterance.onerror = () => {
      if (sessionId === activeSpeakSessionId) options.onEnd?.();
    };

    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    options.onEnd?.();
    return false;
  }
}

export async function speakAsMax(
  text: string,
  options: MaxSpeakOptions = {},
): Promise<boolean> {
  const cfg = loadVoiceConfig();
  if (!text.trim()) {
    options.onEnd?.();
    return false;
  }

  if (!options.forceSpeak && !cfg.enabled) {
    options.onEnd?.();
    return false;
  }

  if (
    !options.forceSpeak &&
    options.quietHours &&
    isWithinQuietHours(new Date(), options.quietHours)
  ) {
    options.onEnd?.();
    return false;
  }

  // Advance session token and stop any prior audio cleanly
  stopMaxSpeaking();
  const mySessionId = activeSpeakSessionId;

  const cleanText = text.replace(/[*_`#]/g, '').replace(/₹/g, 'rupees ');

  let audioUrl: string | null = null;
  if (cfg.mode === 'edge_neural') {
    audioUrl = await tryEdgeNeuralTts(cleanText, cfg);
  } else if (cfg.mode === 'gemini_tts') {
    audioUrl = await tryGeminiNeuralTts(cleanText);
  } else if (cfg.mode === 'openai_tts') {
    audioUrl = await tryOpenAiNeuralTts(cleanText, cfg.openaiVoice);
  }

  // If another speech request started or was cancelled while awaiting synthesis, abort cleanly
  if (mySessionId !== activeSpeakSessionId) {
    if (audioUrl && audioUrl.startsWith('blob:')) URL.revokeObjectURL(audioUrl);
    return false;
  }

  if (audioUrl) {
    if (audioUrl.startsWith('blob:')) activeObjectUrl = audioUrl;
    try {
      const audio = new Audio(audioUrl);
      activeAudioElement = audio;
      audio.onplay = () => {
        if (mySessionId === activeSpeakSessionId) options.onStart?.();
      };
      audio.onended = () => {
        cleanupAudioOnly();
        if (mySessionId === activeSpeakSessionId) options.onEnd?.();
      };
      audio.onerror = () => {
        cleanupAudioOnly();
        if (mySessionId === activeSpeakSessionId) {
          speakWithBrowserNeural(cleanText, cfg, mySessionId, options);
        }
      };
      await audio.play();
      return true;
    } catch {
      cleanupAudioOnly();
    }
  }

  return speakWithBrowserNeural(cleanText, cfg, mySessionId, options);
}

export function startVoiceInput(callbacks: {
  onTranscript: (text: string) => void;
  onError?: (err: string) => void;
  onEnd?: () => void;
}): (() => void) | null {
  if (!isVoiceInputSupported()) {
    callbacks.onError?.('Voice input is not supported in this browser.');
    callbacks.onEnd?.();
    return null;
  }

  const w = window as unknown as {
    SpeechRecognition?: new () => {
      lang: string;
      interimResults: boolean;
      maxAlternatives: number;
      onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      onerror: (ev: { error: string }) => void;
      onend: () => void;
      start: () => void;
      stop: () => void;
    };
    webkitSpeechRecognition?: new () => {
      lang: string;
      interimResults: boolean;
      maxAlternatives: number;
      onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      onerror: (ev: { error: string }) => void;
      onend: () => void;
      start: () => void;
      stop: () => void;
    };
  };

  const Rec = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  if (!Rec) return null;

  const recognition = new Rec();
  recognition.lang = 'en-US';
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  recognition.onresult = (event) => {
    const transcript = event.results?.[0]?.[0]?.transcript?.trim();
    if (transcript) callbacks.onTranscript(transcript);
  };
  recognition.onerror = (event) => {
    callbacks.onError?.(event.error || 'Voice recognition error');
  };
  recognition.onend = () => callbacks.onEnd?.();

  recognition.start();
  return () => {
    try {
      recognition.stop();
    } catch {
      // ignore
    }
  };
}
