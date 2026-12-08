import { useState, type FormEvent } from 'react';
import { UserCheck, X } from 'lucide-react';
import { paiseToRupees, rupeesToPaise, type UserIdentityDossier } from '../../domain';
import type { DirectionTokens } from '../../design-system/directions';

export interface PersonalProfileFormData {
  callsign: string;
  cashRupees: number;
  onlineRupees: number;
  savingsRupees: number;
  savingsGoalRupees: number;
  dailyCapRupees: number;
  weeklyCapRupees: number;
  monthlyCapRupees: number;
  primaryContactName: string;
  personalMemoryNote: string;
  age?: string;
  height?: string;
  weight?: string;
  occupation?: string;
  appearanceNotes?: string;
}

interface PersonalProfileModalProps {
  tokens: DirectionTokens;
  initialCallsign: string;
  initialIdentity?: UserIdentityDossier;
  initialCashPaise: number;
  initialOnlinePaise: number;
  initialSavingsPaise: number;
  initialSavingsGoalPaise: number;
  initialDailyCapPaise: number;
  initialWeeklyCapPaise: number;
  initialMonthlyCapPaise: number;
  initialContactName: string;
  onClose: () => void;
  onApply: (data: PersonalProfileFormData) => void;
}

export function PersonalProfileModal({
  tokens,
  initialCallsign,
  initialIdentity,
  initialCashPaise,
  initialOnlinePaise,
  initialSavingsPaise,
  initialSavingsGoalPaise,
  initialDailyCapPaise,
  initialWeeklyCapPaise,
  initialMonthlyCapPaise,
  initialContactName,
  onClose,
  onApply,
}: PersonalProfileModalProps) {
  const isDefaultName =
    initialCallsign === 'Explorer' ||
    initialCallsign === 'OPERATOR' ||
    initialCallsign === 'DEMO.01';
  const [callsign, setCallsign] = useState(isDefaultName ? '' : initialCallsign);
  const [age, setAge] = useState(initialIdentity?.age ?? '');
  const [height, setHeight] = useState(initialIdentity?.height ?? '');
  const [weight, setWeight] = useState(initialIdentity?.weight ?? '');
  const [occupation, setOccupation] = useState(initialIdentity?.occupation ?? '');
  const [appearanceNotes, setAppearanceNotes] = useState(initialIdentity?.appearanceNotes ?? '');
  const [cash, setCash] = useState(String(paiseToRupees(initialCashPaise)));
  const [online, setOnline] = useState(String(paiseToRupees(initialOnlinePaise)));
  const [savings, setSavings] = useState(String(paiseToRupees(initialSavingsPaise)));
  const [savingsGoal, setSavingsGoal] = useState(String(paiseToRupees(initialSavingsGoalPaise)));
  const [dailyCap, setDailyCap] = useState(String(paiseToRupees(initialDailyCapPaise)));
  const [weeklyCap, setWeeklyCap] = useState(String(paiseToRupees(initialWeeklyCapPaise)));
  const [monthlyCap, setMonthlyCap] = useState(String(paiseToRupees(initialMonthlyCapPaise)));
  const [contactName, setContactName] = useState(initialContactName || 'Dad');
  const [memoryNote, setMemoryNote] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const safeName = callsign.trim() || initialCallsign || 'Explorer';
    onApply({
      callsign: safeName,
      cashRupees: Math.max(0, Number(cash) || 0),
      onlineRupees: Math.max(0, Number(online) || 0),
      savingsRupees: Math.max(0, Number(savings) || 0),
      savingsGoalRupees: Math.max(0, Number(savingsGoal) || 0),
      dailyCapRupees: Math.max(0, Number(dailyCap) || 0),
      weeklyCapRupees: Math.max(0, Number(weeklyCap) || 0),
      monthlyCapRupees: Math.max(0, Number(monthlyCap) || 0),
      primaryContactName: contactName.trim() || 'Dad',
      personalMemoryNote: memoryNote.trim(),
      age: age.trim() || undefined,
      height: height.trim() || undefined,
      weight: weight.trim() || undefined,
      occupation: occupation.trim() || undefined,
      appearanceNotes: appearanceNotes.trim() || undefined,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <form
        onSubmit={handleSubmit}
        className={`${tokens.cardElevatedClass} ${tokens.textPrimary} w-full max-w-lg p-5 sm:p-6 space-y-4 my-6`}
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold flex items-center gap-2">
            <UserCheck className={`w-5 h-5 ${tokens.accentBlue}`} />
            Your Profile &amp; Wallet Defaults
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile setup"
            className={`p-1 rounded-md ${tokens.textMuted}`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className={`text-xs ${tokens.textSecondary}`}>
          Update your name, personal details, starting balances, and allowance caps.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="space-y-1 text-xs font-mono block">
            <span>Your Name / Callsign</span>
            <input
              type="text"
              required
              autoFocus
              value={callsign}
              onChange={(e) => setCallsign(e.target.value)}
              placeholder="Enter your name or callsign"
              className={`${tokens.inputClass} w-full px-3 py-2 text-sm`}
            />
          </label>

          <label className="space-y-1 text-xs font-mono block">
            <span>Primary Income Contact</span>
            <input
              type="text"
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              placeholder="Dad"
              className={`${tokens.inputClass} w-full px-3 py-2 text-sm`}
            />
          </label>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs font-mono">
          <label className="space-y-1 block">
            <span>Age</span>
            <input
              type="text"
              value={age}
              onChange={(e) => setAge(e.target.value)}
              placeholder="Optional"
              className={`${tokens.inputClass} w-full px-2.5 py-1.5`}
            />
          </label>
          <label className="space-y-1 block">
            <span>Height</span>
            <input
              type="text"
              value={height}
              onChange={(e) => setHeight(e.target.value)}
              placeholder="e.g. 5'10"
              className={`${tokens.inputClass} w-full px-2.5 py-1.5`}
            />
          </label>
          <label className="space-y-1 block">
            <span>Weight</span>
            <input
              type="text"
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              placeholder="e.g. 70 kg"
              className={`${tokens.inputClass} w-full px-2.5 py-1.5`}
            />
          </label>
          <label className="space-y-1 block">
            <span>Occupation</span>
            <input
              type="text"
              value={occupation}
              onChange={(e) => setOccupation(e.target.value)}
              placeholder="Student / Dev"
              className={`${tokens.inputClass} w-full px-2.5 py-1.5`}
            />
          </label>
        </div>

        <label className="space-y-1 text-xs font-mono block">
          <span>Looks / Style Notes (optional — Max also learns this in chat)</span>
          <input
            type="text"
            value={appearanceNotes}
            onChange={(e) => setAppearanceNotes(e.target.value)}
            placeholder="Glasses, short hair, style notes..."
            className={`${tokens.inputClass} w-full px-3 py-1.5 text-xs`}
          />
        </label>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs font-mono">
          <label className="space-y-1 block">
            <span>Cash (₹)</span>
            <input
              type="number"
              min={0}
              value={cash}
              onChange={(e) => setCash(e.target.value)}
              className={`${tokens.inputClass} w-full px-2.5 py-1.5`}
            />
          </label>
          <label className="space-y-1 block">
            <span>Online (₹)</span>
            <input
              type="number"
              min={0}
              value={online}
              onChange={(e) => setOnline(e.target.value)}
              className={`${tokens.inputClass} w-full px-2.5 py-1.5`}
            />
          </label>
          <label className="space-y-1 block">
            <span>Savings (₹)</span>
            <input
              type="number"
              min={0}
              value={savings}
              onChange={(e) => setSavings(e.target.value)}
              className={`${tokens.inputClass} w-full px-2.5 py-1.5`}
            />
          </label>
          <label className="space-y-1 block">
            <span>Goal (₹)</span>
            <input
              type="number"
              min={0}
              value={savingsGoal}
              onChange={(e) => setSavingsGoal(e.target.value)}
              className={`${tokens.inputClass} w-full px-2.5 py-1.5`}
            />
          </label>
        </div>

        <div className="grid grid-cols-3 gap-2.5 text-xs font-mono">
          <label className="space-y-1 block">
            <span>Daily Cap (₹)</span>
            <input
              type="number"
              min={0}
              value={dailyCap}
              onChange={(e) => setDailyCap(e.target.value)}
              className={`${tokens.inputClass} w-full px-2.5 py-1.5`}
            />
          </label>
          <label className="space-y-1 block">
            <span>Weekly Cap (₹)</span>
            <input
              type="number"
              min={0}
              value={weeklyCap}
              onChange={(e) => setWeeklyCap(e.target.value)}
              className={`${tokens.inputClass} w-full px-2.5 py-1.5`}
            />
          </label>
          <label className="space-y-1 block">
            <span>Monthly Cap (₹)</span>
            <input
              type="number"
              min={0}
              value={monthlyCap}
              onChange={(e) => setMonthlyCap(e.target.value)}
              className={`${tokens.inputClass} w-full px-2.5 py-1.5`}
            />
          </label>
        </div>

        <label className="space-y-1 text-xs font-mono block">
          <span>Context Note for Max&apos;s Memory (Optional)</span>
          <input
            type="text"
            value={memoryNote}
            onChange={(e) => setMemoryNote(e.target.value)}
            placeholder="e.g. CS student, building web projects, prefers 50m deep blocks"
            className={`${tokens.inputClass} w-full px-3 py-2 text-xs`}
          />
        </label>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className={`${tokens.secondaryButtonClass} px-3.5 py-2`}
          >
            Cancel
          </button>
          <button type="submit" className={`${tokens.primaryButtonClass} px-4 py-2`}>
            Save Profile
          </button>
        </div>
      </form>
    </div>
  );
}

export function toPaiseOrZero(rupees: number): number {
  return Math.max(0, rupeesToPaise(rupees));
}
