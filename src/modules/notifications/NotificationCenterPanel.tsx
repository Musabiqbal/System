import { useState } from 'react';
import { Bell, BellOff, Volume2, VolumeX } from 'lucide-react';
import {
  isWithinQuietHours,
  type QuietHoursConfig,
  type SystemNotification,
} from '../../domain';
import {
  requestBrowserNotificationPermission,
  triggerNotificationAlert,
} from '../../services/alarmAudioService';
import type { DirectionTokens } from '../../design-system/directions';

interface NotificationCenterPanelProps {
  quietHours: QuietHoursConfig;
  notifications: SystemNotification[];
  tokens: DirectionTokens;
  onUpdateQuietHours: (next: QuietHoursConfig) => void;
  onAddNotification: (n: SystemNotification) => void;
}

export function NotificationCenterPanel({
  quietHours,
  notifications,
  tokens,
  onUpdateQuietHours,
  onAddNotification,
}: NotificationCenterPanelProps) {
  const [lastAlertResult, setLastAlertResult] = useState<string | null>(null);
  const currentlyQuiet = isWithinQuietHours(new Date(), quietHours);

  const handleTestAlarm = () => {
    const testNotif: SystemNotification = {
      id: `n-${Date.now()}`,
      title: 'Alarm Check · Priority Focus Block',
      body: currentlyQuiet
        ? 'Quiet Hours active — alarm audio stayed silent.'
        : 'Alarm chime played (outside Quiet Hours).',
      priority: 'alarm',
      category: 'system',
      createdAt: new Date().toISOString(),
      read: false,
    };

    const result = triggerNotificationAlert(testNotif, quietHours);
    onAddNotification({
      ...testNotif,
      audioSuppressedByQuietHours: result.suppressedByQuietHours,
    });

    setLastAlertResult(
      result.audioPlayed
        ? '🔊 Alarm chime played (outside Quiet Hours).'
        : '🔇 Alarm chime suppressed cleanly by Quiet Hours.',
    );
  };

  return (
    <div className={`${tokens.cardClass} p-4 sm:p-5 space-y-4`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="font-mono text-[11px] uppercase tracking-widest opacity-70">
            NOTIFICATIONS & ALARM SYSTEM
          </span>
          <h3 className="font-display text-lg font-bold mt-0.5 flex items-center gap-2">
            {currentlyQuiet ? (
              <BellOff className={`w-5 h-5 ${tokens.accentOrange}`} />
            ) : (
              <Bell className={`w-5 h-5 ${tokens.accentCyan}`} />
            )}
            Quiet Hours & Alarm Routing
          </h3>
        </div>

        <span
          className={`${tokens.badgeClass} ${
            currentlyQuiet ? tokens.tagOrangeClass : tokens.tagCyanClass
          }`}
        >
          {currentlyQuiet ? 'QUIET HOURS ACTIVE' : 'ALARMS ARMED'}
        </span>
      </div>

      {/* Quiet Hours Configurator */}
      <div className={`${tokens.mutedPanelClass} p-3 flex flex-wrap items-center gap-3`}>
        <label className="flex items-center gap-2 text-xs font-mono font-semibold cursor-pointer">
          <input
            type="checkbox"
            checked={quietHours.enabled}
            onChange={(e) => onUpdateQuietHours({ ...quietHours, enabled: e.target.checked })}
          />
          Enable Quiet Hours
        </label>

        <div className="flex items-center gap-2 text-xs font-mono">
          <span>From</span>
          <input
            type="time"
            value={quietHours.startTime}
            onChange={(e) => onUpdateQuietHours({ ...quietHours, startTime: e.target.value })}
            className={`${tokens.inputClass} px-2 py-1 text-xs`}
          />
          <span>to</span>
          <input
            type="time"
            value={quietHours.endTime}
            onChange={(e) => onUpdateQuietHours({ ...quietHours, endTime: e.target.value })}
            className={`${tokens.inputClass} px-2 py-1 text-xs`}
          />
        </div>

        <div className="ml-auto flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void requestBrowserNotificationPermission()}
            className={`${tokens.secondaryButtonClass} px-2.5 py-1.5`}
          >
            OS Permission
          </button>
          <button
            type="button"
            onClick={handleTestAlarm}
            className={`${tokens.primaryButtonClass} px-3 py-1.5 flex items-center gap-1.5`}
          >
            {currentlyQuiet ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            Test Alarm Alert
          </button>
        </div>
      </div>

      {lastAlertResult && (
        <p className={`text-xs font-mono ${tokens.accentCyan}`}>{lastAlertResult}</p>
      )}

      {/* Feed */}
      <div className="space-y-2">
        {notifications.slice(0, 4).map((n) => (
          <div
            key={n.id}
            className={`${tokens.mutedPanelClass} px-3 py-2.5 flex items-start justify-between gap-3`}
          >
            <div>
              <div className="flex items-center gap-2">
                <span className="font-display font-semibold text-sm">{n.title}</span>
                <span
                  className={`${tokens.badgeClass} ${
                    n.priority === 'alarm'
                      ? tokens.tagRedClass
                      : n.priority === 'silent'
                        ? tokens.tagBlueClass
                        : tokens.tagCyanClass
                  }`}
                >
                  {n.priority}
                </span>
              </div>
              <p className={`text-xs mt-0.5 ${tokens.textSecondary}`}>{n.body}</p>
            </div>
            {n.audioSuppressedByQuietHours && (
              <span className="font-mono text-[10px] uppercase opacity-70 shrink-0">
                Muted (Quiet)
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
