import { useState, type FormEvent } from 'react';
import { Inbox, Plus, Zap } from 'lucide-react';
import type { DirectionTokens } from '../../design-system/directions';

interface QuickCaptureBarProps {
  tokens: DirectionTokens;
  onCaptureTitle: (title: string) => void;
  inboxCount: number;
}

/**
 * < 5 second Quick Capture: title-only input that routes straight to Inbox
 * without forcing category or XP ratings.
 */
export function QuickCaptureBar({ tokens, onCaptureTitle, inboxCount }: QuickCaptureBarProps) {
  const [title, setTitle] = useState('');
  const [justCaptured, setJustCaptured] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    onCaptureTitle(trimmed);
    setJustCaptured(trimmed);
    setTitle('');
    setTimeout(() => setJustCaptured(null), 2600);
  };

  return (
    <div className={`${tokens.cardClass} p-3 sm:p-4`}>
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2">
          <Zap className={`w-4 h-4 ${tokens.accentOrange}`} />
          <span className="font-mono text-xs uppercase tracking-wider font-semibold">
            Quick Capture · &lt;5s Inbox Entry
          </span>
        </div>
        <span className={`${tokens.badgeClass} ${tokens.tagBlueClass} flex items-center gap-1`}>
          <Inbox className="w-3 h-3" />
          {inboxCount} in Inbox
        </span>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Type mission title and press Enter (no ratings required)..."
          aria-label="Quick capture mission title"
          className={`${tokens.inputClass} flex-1 px-3 py-2 text-sm`}
        />
        <button
          type="submit"
          className={`${tokens.primaryButtonClass} px-4 py-2 flex items-center justify-center gap-1.5 whitespace-nowrap`}
        >
          <Plus className="w-4 h-4" />
          Capture to Inbox
        </button>
      </form>

      {justCaptured && (
        <p className={`mt-2 text-xs font-mono ${tokens.accentCyan}`}>
          ✓ Captured &ldquo;{justCaptured}&rdquo; → Inbox (unclassified, ready for triage)
        </p>
      )}
    </div>
  );
}
