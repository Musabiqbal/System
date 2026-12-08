import { useState, type FormEvent } from 'react';
import {
  Cloud,
  Eye,
  EyeOff,
  HardDrive,
  KeyRound,
  LogOut,
  Mail,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import type { VisualDirectionId } from '../../domain';
import type { DirectionTokens } from '../../design-system/directions';
import { isSupabaseConfigured } from '../../db/supabaseClient';
import {
  deleteLocalAccount,
  listSavedAccountEmails,
  resetEmailAccountPassword,
  signInWithEmailAccount,
  signOutAccount,
  signUpWithEmailAccount,
  type ActiveAccountSession,
} from '../../db/storageRepository';
import type { SystemDemoState } from '../../db/demoSeed';
import { HamsterMascotSvg } from '../ai-hamster/HamsterMascotSvg';

interface EmailAuthModalProps {
  tokens: DirectionTokens;
  activeSession: ActiveAccountSession | null;
  guestWorkspace?: SystemDemoState;
  onClose: () => void;
  onOpenProfile?: () => void;
  onAuthSuccess: (params: {
    session: ActiveAccountSession;
    workspaceState: SystemDemoState;
    direction: VisualDirectionId;
    notice: string;
  }) => void;
  onSignedOut: (params: {
    workspaceState: SystemDemoState;
    direction: VisualDirectionId;
  }) => void;
}

export function EmailAuthModal({
  tokens,
  activeSession,
  guestWorkspace,
  onClose,
  onOpenProfile,
  onAuthSuccess,
  onSignedOut,
}: EmailAuthModalProps) {
  const [view, setView] = useState<'signin' | 'signup' | 'reset'>('signin');
  const [email, setEmail] = useState(activeSession?.email ?? '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [savedAccounts, setSavedAccounts] = useState(() =>
    listSavedAccountEmails().filter((a) => a.email !== activeSession?.email),
  );

  const handleDeleteSaved = async (targetEmail: string) => {
    const res = await deleteLocalAccount(targetEmail);
    setSavedAccounts(listSavedAccountEmails().filter((a) => a.email !== activeSession?.email));
    if (email.trim().toLowerCase() === targetEmail.toLowerCase()) {
      setEmail('');
    }
    if (res.wasActiveSession && res.guestState && res.guestDirection) {
      onSignedOut({ workspaceState: res.guestState, direction: res.guestDirection });
      onClose();
    } else {
      setInfoMsg(`Removed saved account ${targetEmail}.`);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    if (view === 'reset') {
      setBusy(true);
      const res = await resetEmailAccountPassword({
        email,
        newPassword: password,
      });
      setBusy(false);
      if (!res.ok) {
        setErrorMsg(res.error ?? 'Could not reset password.');
        return;
      }
      setInfoMsg(res.message ?? 'Password updated.');
      setPassword('');
      setView('signin');
      return;
    }

    if (view === 'signup') {
      if (password !== confirmPassword) {
        setErrorMsg('Passwords do not match.');
        return;
      }
      setBusy(true);
      const res = await signUpWithEmailAccount({
        email,
        password,
        displayName,
        carryGuestWorkspace: guestWorkspace,
      });
      setBusy(false);
      if (!res.ok) {
        setErrorMsg(res.error ?? 'Could not create account.');
        return;
      }
      if (res.requiresEmailConfirmation) {
        setInfoMsg(res.notice ?? 'Please confirm your email address, then sign in.');
        setView('signin');
        return;
      }
      if (res.session && res.workspaceState && res.direction) {
        onAuthSuccess({
          session: res.session,
          workspaceState: res.workspaceState,
          direction: res.direction,
          notice: res.notice ?? `Account ready for ${res.session.email}`,
        });
        onClose();
      }
      return;
    }

    setBusy(true);
    const res = await signInWithEmailAccount({ email, password });
    setBusy(false);
    if (!res.ok || !res.session || !res.workspaceState || !res.direction) {
      setErrorMsg(res.error ?? 'Could not sign in.');
      return;
    }
    onAuthSuccess({
      session: res.session,
      workspaceState: res.workspaceState,
      direction: res.direction,
      notice: res.notice ?? `Signed in as ${res.session.email}`,
    });
    onClose();
  };

  const handleSignOut = async () => {
    setBusy(true);
    const guest = await signOutAccount();
    setBusy(false);
    onSignedOut(guest);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div
        className={`${tokens.cardElevatedClass} ${tokens.textPrimary} w-full max-w-md p-5 sm:p-6 space-y-4 my-6`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <HamsterMascotSvg
              mood="idle"
              contextProp="command"
              activity="espresso_sip"
              size={42}
              accentHex={tokens.chartStrokePrimary}
            />
            <div>
              <h2 className="font-display text-lg font-bold leading-tight">
                {activeSession
                  ? 'Account & Profile'
                  : view === 'signup'
                    ? 'Create Your Account'
                    : view === 'reset'
                      ? 'Reset Password'
                      : 'Sign In to SYSTEM'}
              </h2>
              <p className={`text-[11px] ${tokens.textMuted}`}>
                {activeSession
                  ? 'Your missions, wallet & Max memory stay private to you.'
                  : 'Keep your progress, wallet & personal memory synced cleanly.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close email sign-in dialog"
            className={`p-1 rounded-md ${tokens.textMuted}`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {activeSession ? (
          <div className="space-y-4">
            <div className={`${tokens.mutedPanelClass} p-4 space-y-2`}>
              <div className="flex items-center justify-between gap-2">
                <span className="font-display font-bold text-sm truncate">
                  {activeSession.displayName}
                </span>
                <span className={`${tokens.badgeClass} ${tokens.tagCyanClass} shrink-0`}>
                  {activeSession.mode === 'supabase' ? 'Cloud Synced' : 'Signed In'}
                </span>
              </div>
              <div className={`font-mono text-xs ${tokens.textMuted}`}>{activeSession.email}</div>
            </div>

            {savedAccounts.length > 0 && (
              <div className="space-y-1.5">
                <div className={`font-mono text-[10px] uppercase ${tokens.textMuted}`}>
                  Switch Saved Account
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {savedAccounts.map((acct) => (
                    <div
                      key={acct.email}
                      className={`${tokens.secondaryButtonClass} inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 text-[11px]`}
                    >
                      <button
                        type="button"
                        onClick={async () => {
                          await handleSignOut();
                          setEmail(acct.email);
                        }}
                      >
                        {acct.displayName} ({acct.email})
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteSaved(acct.email)}
                        aria-label={`Remove saved account ${acct.email}`}
                        title="Remove saved account"
                        className="opacity-60 hover:opacity-100 p-0.5"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-2">
                {onOpenProfile && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenProfile();
                    }}
                    className={`${tokens.secondaryButtonClass} px-3 py-2 flex items-center gap-1.5 text-xs`}
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    Edit Profile
                  </button>
                )}
                {activeSession.mode === 'local' && (
                  <button
                    type="button"
                    onClick={() => void handleDeleteSaved(activeSession.email)}
                    className={`${tokens.secondaryButtonClass} px-2.5 py-2 flex items-center gap-1 text-xs ${tokens.accentRed}`}
                    title="Delete this local account & its saved data"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 ml-auto">
                <button
                  type="button"
                  onClick={onClose}
                  className={`${tokens.secondaryButtonClass} px-3 py-2 text-xs`}
                >
                  Close
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleSignOut()}
                  className={`${tokens.primaryButtonClass} px-4 py-2 text-xs flex items-center gap-1.5`}
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              </div>
            </div>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3.5">
            {view !== 'reset' && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setView('signin');
                    setErrorMsg(null);
                  }}
                  className={
                    view === 'signin'
                      ? `${tokens.primaryButtonClass} py-2 text-xs flex items-center justify-center gap-1.5`
                      : `${tokens.secondaryButtonClass} py-2 text-xs flex items-center justify-center gap-1.5`
                  }
                >
                  <Mail className="w-3.5 h-3.5" />
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setView('signup');
                    setErrorMsg(null);
                  }}
                  className={
                    view === 'signup'
                      ? `${tokens.primaryButtonClass} py-2 text-xs flex items-center justify-center gap-1.5`
                      : `${tokens.secondaryButtonClass} py-2 text-xs flex items-center justify-center gap-1.5`
                  }
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  Create Account
                </button>
              </div>
            )}

            {view === 'signin' && savedAccounts.length > 0 && (
              <div className="space-y-1">
                <div className={`font-mono text-[10px] uppercase ${tokens.textMuted}`}>
                  Quick-Fill Saved Email
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {savedAccounts.map((acct) => (
                    <div
                      key={acct.email}
                      className={`${tokens.mutedPanelClass} inline-flex items-center gap-1 pl-2.5 pr-1.5 py-1 text-[11px] font-mono`}
                    >
                      <button
                        type="button"
                        onClick={() => setEmail(acct.email)}
                        className="hover:underline"
                      >
                        {acct.email}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteSaved(acct.email)}
                        aria-label={`Delete saved account ${acct.email}`}
                        title={`Delete ${acct.email}`}
                        className="opacity-60 hover:opacity-100 p-0.5"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {view === 'signup' && (
              <label className="space-y-1 text-xs font-mono block">
                <span>Your Name / Callsign</span>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Enter your name"
                  className={`${tokens.inputClass} w-full px-3 py-2 text-sm`}
                />
              </label>
            )}

            <label className="space-y-1 text-xs font-mono block">
              <span>Email Address</span>
              <input
                type="email"
                required
                autoFocus
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className={`${tokens.inputClass} w-full px-3 py-2 text-sm`}
              />
            </label>

            {(view !== 'reset' || !isSupabaseConfigured) && (
              <label className="space-y-1 text-xs font-mono block">
                <div className="flex items-center justify-between">
                  <span>{view === 'reset' ? 'New Password' : 'Password'}</span>
                  {view === 'signin' && (
                    <button
                      type="button"
                      onClick={() => {
                        setView('reset');
                        setErrorMsg(null);
                        setInfoMsg(null);
                      }}
                      className={`text-[11px] ${tokens.accentBlue} hover:underline`}
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className={`${tokens.inputClass} w-full px-3 py-2 pr-10 text-sm`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className={`absolute right-2.5 top-1/2 -translate-y-1/2 ${tokens.textMuted}`}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </label>
            )}

            {view === 'signup' && (
              <label className="space-y-1 text-xs font-mono block">
                <span>Confirm Password</span>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className={`${tokens.inputClass} w-full px-3 py-2 text-sm`}
                />
              </label>
            )}

            {errorMsg && (
              <div className={`${tokens.mutedPanelClass} px-3 py-2 text-xs ${tokens.accentRed}`}>
                {errorMsg}
              </div>
            )}

            {infoMsg && (
              <div className={`${tokens.mutedPanelClass} px-3 py-2 text-xs ${tokens.accentCyan}`}>
                {infoMsg}
              </div>
            )}

            <div className="flex items-center justify-between pt-1">
              <span className={`font-mono text-[10px] flex items-center gap-1 ${tokens.textMuted}`}>
                {isSupabaseConfigured ? (
                  <>
                    <Cloud className="w-3.5 h-3.5" />
                    Supabase Cloud
                  </>
                ) : (
                  <>
                    <HardDrive className="w-3.5 h-3.5" />
                    Private Local Account
                  </>
                )}
              </span>

              <div className="flex gap-2">
                {view === 'reset' ? (
                  <button
                    type="button"
                    onClick={() => {
                      setView('signin');
                      setErrorMsg(null);
                    }}
                    className={`${tokens.secondaryButtonClass} px-3 py-2 text-xs`}
                  >
                    Back
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onClose}
                    className={`${tokens.secondaryButtonClass} px-3 py-2 text-xs`}
                  >
                    Cancel
                  </button>
                )}
                <button
                  type="submit"
                  disabled={busy}
                  className={`${tokens.primaryButtonClass} px-4 py-2 text-xs flex items-center gap-1.5`}
                >
                  {view === 'reset' ? (
                    <KeyRound className="w-3.5 h-3.5" />
                  ) : (
                    <ShieldCheck className="w-3.5 h-3.5" />
                  )}
                  {busy
                    ? 'Working...'
                    : view === 'reset'
                      ? 'Update Password'
                      : view === 'signin'
                        ? 'Sign In'
                        : 'Create Account'}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
