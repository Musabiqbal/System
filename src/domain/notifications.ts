import type { QuietHoursConfig, SystemNotification } from './types';

function parseTimeToMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return ((h % 24) + 24) % 24 * 60 + Math.max(0, Math.min(59, m));
}

/**
 * Evaluates whether a given local time falls inside configured Quiet Hours.
 * Handles overnight wraparound (e.g., 22:30 -> 07:00) cleanly.
 */
export function isWithinQuietHours(date: Date, config: QuietHoursConfig): boolean {
  if (!config.enabled) return false;

  const currentMinutes = date.getHours() * 60 + date.getMinutes();
  const start = parseTimeToMinutes(config.startTime);
  const end = parseTimeToMinutes(config.endTime);

  if (start === end) return false;
  if (start < end) {
    return currentMinutes >= start && currentMinutes < end;
  }
  // Overnight window (e.g. 22:30 .. 07:00)
  return currentMinutes >= start || currentMinutes < end;
}

export function shouldPlayAlarmAudio(
  notification: Pick<SystemNotification, 'priority'>,
  config: QuietHoursConfig,
  now: Date = new Date(),
): { playAudio: boolean; suppressedByQuietHours: boolean } {
  if (notification.priority !== 'alarm') {
    return { playAudio: false, suppressedByQuietHours: false };
  }

  const quiet = isWithinQuietHours(now, config);
  if (quiet) {
    return { playAudio: false, suppressedByQuietHours: true };
  }

  return { playAudio: true, suppressedByQuietHours: false };
}
