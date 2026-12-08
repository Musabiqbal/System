import { useState } from 'react';
import { Bell, BellOff, Clock, Trash2, Volume2, VolumeX } from 'lucide-react';
import {
  isWithinQuietHours,
  type Mission,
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
  missions: Mission[];
  tokens: DirectionTokens;
  onUpdateQuietHours: (next: QuietHoursConfig) => void;
  onAddNotification: (n: SystemNotification) => void;
  onDeleteNotification: (id: string) => void;
  onToggleMissionAlarm: (missionId: string, enabled: boolean) => void;
}

export function NotificationCenterPanel({
  quietHours,
  notifications,
  missions,
  tokens,
  onUpdateQuietHours,
  onAddNotification,
  onDeleteNotification,
  onToggleMissionAlarm,
}: NotificationCenterPanelProps) {
  const [lastAlertResult, setLastAlertResult] = useState<string | null>(null);
  const currentlyQuiet = isWithinQuietHours(new Date(), quietHours);

  const timedMissions = missions
    .filter(
      (m) =>
        m.status !== 'Completed' &&
        m.status !== 'Archived' &&
        Boolean(m.scheduledTime),
    )
    .sort((a, b) =>
      `${a.scheduledDate ?? ''} ${a.scheduledTime ?? ''}`.localeCompare(
        `${b.scheduledDate ?? ''} ${b.scheduledTime ?? ''}`,
      ),
    );

  const handleTestAlarm = () => {
    const testNotif: SystemNotification = {
      id: `n-${Date.now()}`,
      title: 'Alarm Check · Priority Focus Block',
      body:
        currentlyQuiet && !quietHours.allowUrgentOverride
          ? 'Quiet Hours active — alarm audio stayed silent.'
          : 'Alarm chime played.',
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
        ? '🔊 Alarm chime played.'
        : '🔇 Alarm chime suppressed cleanly by Quiet Hours.',
    );
  };

  return (
    <div className={`${tokens.cardClass} p-4 sm:p-5 space-y-4`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="font-mono text-[11px] uppercase tracking-widest opacity-70">
            NOTIFICATIONS &amp; SCHEDULED TASK ALARMS
          </span>
          <h3 className="font-display text-lg font-bold mt-0.5 flex items-center gap-2">
            {currentlyQuiet ? (
              <BellOff className={`w-5 h-5 ${tokens.accentOrange}`} />
            ) : (
              <Bell className={`w-5 h-5 ${tokens.accentCyan}`} />
            )}
            Task Alarms &amp; Quiet Hours
          </h3>
        </div>

        <span
          className={`${tokens.badgeClass} ${
            currentlyQuiet && !quietHours.allowUrgentOverride
              ? tokens.tagOrangeClass
              : tokens.tagCyanClass
          }`}
        >
          {currentlyQuiet && !quietHours.allowUrgentOverride
            ? 'QUIET HOURS ACTIVE'
            : `${timedMissions.filter((m) => m.reminderEnabled !== false).length} ALARMS ARMED`}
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

        <label className="flex items-center gap-1.5 text-xs font-mono cursor-pointer">
          <input
            type="checkbox"
            checked={quietHours.allowUrgentOverride}
            onChange={(e) =>
              onUpdateQuietHours({ ...quietHours, allowUrgentOverride: e.target.checked })
            }
          />
          Play mission alarms even in Quiet Hours
        </label>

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
            {currentlyQuiet && !quietHours.allowUrgentOverride ? (
              <VolumeX className="w-3.5 h-3.5" />
            ) : (
              <Volume2 className="w-3.5 h-3.5" />
            )}
            Test Alarm Alert
          </button>
        </div>
      </div>

      {lastAlertResult && (
        <p className={`text-xs font-mono ${tokens.accentCyan}`}>{lastAlertResult}</p>
      )}

      {/* Scheduled Mission Alarms */}
      <div className="space-y-2">
        <div className="font-mono text-[10px] uppercase opacity-70 flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5" />
          Scheduled Mission Alarms ({timedMissions.length})
        </div>
        {timedMissions.length === 0 ? (
          <p className={`text-xs ${tokens.textMuted}`}>
            No timed missions yet. Open any Mission → Edit and pick an Alarm Time to trigger desktop chimes and alerts at that exact time.
          </p>
        ) : (
          timedMissions.map((m) => (
            <div
              key={m.id}
              className={`${tokens.mutedPanelClass} px-3 py-2 flex items-center justify-between gap-3 text-xs`}
            >
              <div className="min-w-0">
                <div className="font-display font-semibold truncate">
                  {m.emoji ? `${m.emoji} ` : ''}
                  {m.title}
                </div>
                <div className={`font-mono text-[11px] ${tokens.textMuted}`}>
                  {m.scheduledDate || 'Today'} at {m.scheduledTime}{' '}
                  {m.reminderMinutesBefore ? `(${m.reminderMinutesBefore}m early)` : '(at exact time)'}
                </div>
              </div>
              <label className="flex items-center gap-1.5 font-mono text-[11px] cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={m.reminderEnabled !== false}
                  onChange={(e) => onToggleMissionAlarm(m.id, e.target.checked)}
                />
                {m.reminderEnabled !== false ? 'Armed' : 'Muted'}
              </label>
            </div>
          ))
        )}
      </div>

      {/* Feed */}
      <div className="space-y-2 pt-1 border-t border-current/10">
        <div className="font-mono text-[10px] uppercase opacity-70">
          Alert History ({notifications.length})
        </div>
        {notifications.length === 0 ? (
          <p className={`text-xs ${tokens.textMuted}`}>No notifications recorded yet.</p>
        ) : (
          notifications.map((n) => (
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
              <div className="flex items-center gap-2 shrink-0">
                {n.audioSuppressedByQuietHours && (
                  <span className="font-mono text-[10px] uppercase opacity-70">Quiet Suppressed</span>
                )}
                <button
                  type="button"
                  onClick={() => onDeleteNotification(n.id)}
                  aria-label="Delete notification"
                  className={`p-1 ${tokens.accentRed} opacity-70 hover:opacity-100`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
