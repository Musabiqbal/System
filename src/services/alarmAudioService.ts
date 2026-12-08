import { shouldPlayAlarmAudio, type QuietHoursConfig, type SystemNotification } from '../domain';

/**
 * Plays a distinct, modern 3-pulse creative-tech chime via Web Audio API
 * ONLY when Quiet Hours allow it. Zero external audio assets needed.
 */
export function triggerNotificationAlert(
  notification: Pick<SystemNotification, 'title' | 'body' | 'priority'>,
  quietHours: QuietHoursConfig,
  now: Date = new Date(),
): { audioPlayed: boolean; suppressedByQuietHours: boolean; browserNotified: boolean } {
  const { playAudio, suppressedByQuietHours } = shouldPlayAlarmAudio(notification, quietHours, now);

  if (playAudio && typeof window !== 'undefined') {
    playSynthesizedAlarmChime();
  }

  let browserNotified = false;
  if (
    typeof window !== 'undefined' &&
    'Notification' in window &&
    window.Notification.permission === 'granted'
  ) {
    new window.Notification(notification.title, {
      body: notification.body,
      silent: !playAudio,
    });
    browserNotified = true;
  }

  return {
    audioPlayed: playAudio,
    suppressedByQuietHours,
    browserNotified,
  };
}

export async function requestBrowserNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return window.Notification.requestPermission();
}

function playSynthesizedAlarmChime(): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99]; // C5 -> E5 -> G5 crisp tech triad
    const start = ctx.currentTime;

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start + idx * 0.14);

      gain.gain.setValueAtTime(0.001, start + idx * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.16, start + idx * 0.14 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, start + idx * 0.14 + 0.35);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start + idx * 0.14);
      osc.stop(start + idx * 0.14 + 0.36);
    });
  } catch {
    // Ignore autoplay restrictions before user gesture
  }
}
