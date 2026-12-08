import type { VisualDirectionId } from '../domain';
import {
  createFreshLiveWorkspace,
  createInitialDemoState,
  type SystemDemoState,
} from './demoSeed';
import { isSupabaseConfigured, supabase } from './supabaseClient';

const STATE_STORAGE_KEY = 'system_os_state_v2';
const LEGACY_STATE_KEY = 'system_os_state_v1';
const DIRECTION_STORAGE_KEY = 'system_os_direction_v2';
const LOCAL_ACCOUNTS_KEY = 'system_local_accounts_v1';
const ACTIVE_SESSION_KEY = 'system_active_session_v1';
const DEFAULT_THEME_ID: VisualDirectionId = 'zine_collage_tech';

export interface ActiveAccountSession {
  email: string;
  displayName: string;
  mode: 'supabase' | 'local';
  signedInAt: string;
}

interface LocalAccountRecord {
  email: string;
  displayName: string;
  salt: string;
  passwordHash: string;
  createdAt: string;
}

export interface EmailAuthResult {
  ok: boolean;
  error?: string;
  notice?: string;
  requiresEmailConfirmation?: boolean;
  session?: ActiveAccountSession;
  workspaceState?: SystemDemoState;
  direction?: VisualDirectionId;
}

export function normalizeAccountEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmailAddress(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(normalizeAccountEmail(email));
}

function getStateKeyForEmail(email?: string | null): string {
  const clean = email ? normalizeAccountEmail(email) : '';
  return clean ? `system_os_acct_state_${clean}` : STATE_STORAGE_KEY;
}

function getDirectionKeyForEmail(email?: string | null): string {
  const clean = email ? normalizeAccountEmail(email) : '';
  return clean ? `system_os_acct_dir_${clean}` : DIRECTION_STORAGE_KEY;
}

async function hashSecret(secret: string, salt: string): Promise<string> {
  const input = `${salt}::${secret}`;
  try {
    if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.subtle) {
      const encoded = new TextEncoder().encode(input);
      const digest = await globalThis.crypto.subtle.digest('SHA-256', encoded);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // Fallback below for non-subtle contexts
  }
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fnv-${(h >>> 0).toString(16)}`;
}

function hydrateWorkspaceState(rawJson: string | null): SystemDemoState | null {
  if (!rawJson) return null;
  try {
    const parsed = JSON.parse(rawJson) as SystemDemoState;
    if (!parsed || !parsed.player || !parsed.pools) return null;
    const base = createFreshLiveWorkspace(parsed.player.callsign || 'Explorer');
    const unlocked = Array.isArray(parsed.unlockedThemes) && parsed.unlockedThemes.length > 0
      ? Array.from(new Set<VisualDirectionId>([DEFAULT_THEME_ID, ...parsed.unlockedThemes]))
      : [DEFAULT_THEME_ID];
    return {
      ...base,
      ...parsed,
      isDemoData: false,
      unlockedThemes: unlocked,
      seasonArchives: parsed.seasonArchives ?? [],
      budgetSchedule: parsed.budgetSchedule ?? { weeklyStartDay: 1, monthlyResetDay: 1 },
      focusHistory: parsed.focusHistory ?? [],
      savedAudioStations: parsed.savedAudioStations ?? [],
      dailyQuote: parsed.dailyQuote,
      aiConversation: parsed.aiConversation ?? base.aiConversation,
      aiMemoryNotes: parsed.aiMemoryNotes ?? base.aiMemoryNotes,
      userIdentity: parsed.userIdentity ?? base.userIdentity,
      savingsGoalPaise: parsed.savingsGoalPaise ?? base.savingsGoalPaise,
    };
  } catch {
    return null;
  }
}

function loadLocalAccounts(): Record<string, LocalAccountRecord> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(LOCAL_ACCOUNTS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, LocalAccountRecord>) : {};
  } catch {
    return {};
  }
}

function saveLocalAccounts(accounts: Record<string, LocalAccountRecord>): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCAL_ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {
    // ignore quota issues
  }
}

export function listSavedAccountEmails(): { email: string; displayName: string }[] {
  const accounts = loadLocalAccounts();
  return Object.values(accounts).map((a) => ({
    email: a.email,
    displayName: a.displayName,
  }));
}

export function getActiveAuthSession(): ActiveAccountSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(ACTIVE_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ActiveAccountSession;
    return parsed?.email ? parsed : null;
  } catch {
    return null;
  }
}

function saveActiveAuthSession(session: ActiveAccountSession | null): void {
  if (typeof window === 'undefined') return;
  if (!session) {
    window.localStorage.removeItem(ACTIVE_SESSION_KEY);
    return;
  }
  window.localStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify(session));
}

export function loadPersistedState(emailOverride?: string | null): SystemDemoState {
  if (typeof window === 'undefined') {
    return createFreshLiveWorkspace('Explorer');
  }
  const activeEmail =
    emailOverride !== undefined ? emailOverride : getActiveAuthSession()?.email ?? null;
  const key = getStateKeyForEmail(activeEmail);
  const hydrated = hydrateWorkspaceState(window.localStorage.getItem(key));
  if (hydrated) return hydrated;

  // Migrate personal non-demo v1 state seamlessly if present for guest
  if (!activeEmail) {
    try {
      const legacyRaw = window.localStorage.getItem(LEGACY_STATE_KEY);
      if (legacyRaw) {
        const legacy = JSON.parse(legacyRaw) as SystemDemoState;
        if (legacy && legacy.isDemoData === false) {
          const migrated = hydrateWorkspaceState(legacyRaw);
          if (migrated) return migrated;
        }
      }
    } catch {
      // ignore legacy parse error
    }
  }

  if (activeEmail) {
    const acct = loadLocalAccounts()[normalizeAccountEmail(activeEmail)];
    const callsign = acct?.displayName || activeEmail.split('@')[0] || 'Explorer';
    return createFreshLiveWorkspace(callsign);
  }
  return createFreshLiveWorkspace('Explorer');
}

export function savePersistedState(state: SystemDemoState, emailOverride?: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    const activeEmail =
      emailOverride !== undefined ? emailOverride : getActiveAuthSession()?.email ?? null;
    window.localStorage.setItem(getStateKeyForEmail(activeEmail), JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export function loadPersistedDirection(emailOverride?: string | null): VisualDirectionId {
  if (typeof window === 'undefined') return DEFAULT_THEME_ID;
  const activeEmail =
    emailOverride !== undefined ? emailOverride : getActiveAuthSession()?.email ?? null;
  const saved = window.localStorage.getItem(
    getDirectionKeyForEmail(activeEmail),
  ) as VisualDirectionId | null;
  return saved ?? DEFAULT_THEME_ID;
}

export function savePersistedDirection(
  id: VisualDirectionId,
  emailOverride?: string | null,
): void {
  if (typeof window === 'undefined') return;
  const activeEmail =
    emailOverride !== undefined ? emailOverride : getActiveAuthSession()?.email ?? null;
  window.localStorage.setItem(getDirectionKeyForEmail(activeEmail), id);
}

function buildNewAccountWorkspace(displayName: string, guestSnapshot?: SystemDemoState): SystemDemoState {
  const safeCallsign = displayName.trim() || 'Explorer';
  const base = guestSnapshot && !guestSnapshot.isDemoData && guestSnapshot.missions.length > 0
    ? {
        ...guestSnapshot,
        player: { ...guestSnapshot.player, callsign: safeCallsign },
        userIdentity: {
          ...guestSnapshot.userIdentity,
          fullName: displayName.trim() || guestSnapshot.userIdentity.fullName,
          lastUpdatedAt: new Date().toISOString(),
        },
        unlockedThemes: Array.from(
          new Set<VisualDirectionId>([DEFAULT_THEME_ID, ...guestSnapshot.unlockedThemes]),
        ),
      }
    : createFreshLiveWorkspace(safeCallsign);

  return {
    ...base,
    isDemoData: false,
    userIdentity: {
      ...base.userIdentity,
      fullName: displayName.trim(),
      lastUpdatedAt: new Date().toISOString(),
    },
    aiConversation: [
      {
        id: `msg-acct-${Date.now()}`,
        role: 'max',
        text: `Welcome, ${safeCallsign}. Your account workspace is active and saved privately. Drop your first mission into Quick Capture whenever you're ready.`,
        providerLabel: 'Max',
        createdAt: new Date().toISOString(),
      },
    ],
  };
}

export async function syncWorkspaceToCloud(
  state: SystemDemoState,
  direction: VisualDirectionId,
  session?: ActiveAccountSession | null,
): Promise<void> {
  const active = session ?? getActiveAuthSession();
  if (!isSupabaseConfigured || !supabase || active?.mode !== 'supabase') return;
  try {
    const { data } = await supabase.auth.getUser();
    if (!data.user?.id) return;
    await supabase.from('user_workspaces').upsert(
      {
        user_id: data.user.id,
        workspace_state: state,
        active_direction: direction,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' },
    );
  } catch {
    // Cloud sync is best-effort when Supabase schema is applied
  }
}

async function pullCloudWorkspace(userId: string): Promise<{
  workspaceState?: SystemDemoState;
  direction?: VisualDirectionId;
} | null> {
  if (!isSupabaseConfigured || !supabase) return null;
  try {
    const { data, error } = await supabase
      .from('user_workspaces')
      .select('workspace_state, active_direction')
      .eq('user_id', userId)
      .maybeSingle();
    if (error || !data) return null;
    return {
      workspaceState: hydrateWorkspaceState(JSON.stringify(data.workspace_state)) ?? undefined,
      direction: (data.active_direction as VisualDirectionId) || DEFAULT_THEME_ID,
    };
  } catch {
    return null;
  }
}

export async function restoreSupabaseSession(): Promise<{
  session: ActiveAccountSession;
  workspaceState: SystemDemoState;
  direction: VisualDirectionId;
} | null> {
  if (!isSupabaseConfigured || !supabase) return null;
  try {
    const { data } = await supabase.auth.getSession();
    const user = data.session?.user;
    if (!user?.email) return null;
    const email = normalizeAccountEmail(user.email);
    const metaName = (user.user_metadata?.callsign as string | undefined) ?? email.split('@')[0];
    const session: ActiveAccountSession = {
      email,
      displayName: metaName,
      mode: 'supabase',
      signedInAt: new Date().toISOString(),
    };
    saveActiveAuthSession(session);
    const cloud = await pullCloudWorkspace(user.id);
    if (cloud?.workspaceState) {
      savePersistedState(cloud.workspaceState, email);
      savePersistedDirection(cloud.direction ?? DEFAULT_THEME_ID, email);
      return {
        session,
        workspaceState: cloud.workspaceState,
        direction: cloud.direction ?? DEFAULT_THEME_ID,
      };
    }
    return {
      session,
      workspaceState: loadPersistedState(email),
      direction: loadPersistedDirection(email),
    };
  } catch {
    return null;
  }
}

export async function signUpWithEmailAccount(params: {
  email: string;
  password: string;
  displayName?: string;
  carryGuestWorkspace?: SystemDemoState;
}): Promise<EmailAuthResult> {
  const email = normalizeAccountEmail(params.email);
  if (!isValidEmailAddress(email)) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }
  if (params.password.length < 6) {
    return { ok: false, error: 'Password must be at least 6 characters.' };
  }
  const displayName = (params.displayName ?? '').trim() || email.split('@')[0];

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.auth.signUp({
      email,
      password: params.password,
      options: { data: { callsign: displayName } },
    });
    if (error) {
      return { ok: false, error: error.message };
    }
    const workspace = buildNewAccountWorkspace(displayName, params.carryGuestWorkspace);
    savePersistedState(workspace, email);
    savePersistedDirection(DEFAULT_THEME_ID, email);

    if (!data.session) {
      return {
        ok: true,
        requiresEmailConfirmation: true,
        notice: 'Check your inbox to confirm your email address, then sign in.',
      };
    }

    const session: ActiveAccountSession = {
      email,
      displayName,
      mode: 'supabase',
      signedInAt: new Date().toISOString(),
    };
    saveActiveAuthSession(session);
    await syncWorkspaceToCloud(workspace, DEFAULT_THEME_ID, session);
    return {
      ok: true,
      session,
      workspaceState: workspace,
      direction: DEFAULT_THEME_ID,
      notice: `Welcome, ${displayName}!`,
    };
  }

  const accounts = loadLocalAccounts();
  if (accounts[email]) {
    return { ok: false, error: 'An account with this email already exists. Please Sign In.' };
  }
  const salt = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const passwordHash = await hashSecret(params.password, salt);
  accounts[email] = {
    email,
    displayName,
    salt,
    passwordHash,
    createdAt: new Date().toISOString(),
  };
  saveLocalAccounts(accounts);

  const workspace = buildNewAccountWorkspace(displayName, params.carryGuestWorkspace);
  savePersistedState(workspace, email);
  savePersistedDirection(DEFAULT_THEME_ID, email);

  const session: ActiveAccountSession = {
    email,
    displayName,
    mode: 'local',
    signedInAt: new Date().toISOString(),
  };
  saveActiveAuthSession(session);

  return {
    ok: true,
    session,
    workspaceState: workspace,
    direction: DEFAULT_THEME_ID,
    notice: `Account ready for ${displayName}.`,
  };
}

export async function signInWithEmailAccount(params: {
  email: string;
  password: string;
}): Promise<EmailAuthResult> {
  const email = normalizeAccountEmail(params.email);
  if (!isValidEmailAddress(email)) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }
  if (!params.password) {
    return { ok: false, error: 'Please enter your password.' };
  }

  if (isSupabaseConfigured && supabase) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password: params.password,
    });
    if (error || !data.user) {
      return { ok: false, error: error?.message ?? 'Sign-in failed.' };
    }
    const metaName =
      (data.user.user_metadata?.callsign as string | undefined) ?? email.split('@')[0];
    const session: ActiveAccountSession = {
      email,
      displayName: metaName,
      mode: 'supabase',
      signedInAt: new Date().toISOString(),
    };
    saveActiveAuthSession(session);

    const cloud = await pullCloudWorkspace(data.user.id);
    const workspace = cloud?.workspaceState ?? loadPersistedState(email);
    const direction = cloud?.direction ?? loadPersistedDirection(email);
    savePersistedState(workspace, email);
    savePersistedDirection(direction, email);

    return {
      ok: true,
      session,
      workspaceState: workspace,
      direction,
      notice: `Welcome back, ${metaName}.`,
    };
  }

  const accounts = loadLocalAccounts();
  const record = accounts[email];
  if (!record) {
    return { ok: false, error: 'No account found for that email. Create an account first.' };
  }
  const candidateHash = await hashSecret(params.password, record.salt);
  if (candidateHash !== record.passwordHash) {
    return { ok: false, error: 'Incorrect password for this account.' };
  }

  const session: ActiveAccountSession = {
    email,
    displayName: record.displayName,
    mode: 'local',
    signedInAt: new Date().toISOString(),
  };
  saveActiveAuthSession(session);

  return {
    ok: true,
    session,
    workspaceState: loadPersistedState(email),
    direction: loadPersistedDirection(email),
    notice: `Welcome back, ${record.displayName}.`,
  };
}

export async function resetEmailAccountPassword(params: {
  email: string;
  newPassword?: string;
}): Promise<{ ok: boolean; message?: string; error?: string }> {
  const email = normalizeAccountEmail(params.email);
  if (!isValidEmailAddress(email)) {
    return { ok: false, error: 'Please enter a valid email address.' };
  }

  if (isSupabaseConfigured && supabase) {
    const { error } = await supabase.auth.resetPasswordForEmail(email);
    return error
      ? { ok: false, error: error.message }
      : { ok: true, message: `Password reset email sent to ${email}.` };
  }

  const accounts = loadLocalAccounts();
  const record = accounts[email];
  if (!record) {
    return { ok: false, error: 'No local account found for that email.' };
  }
  const nextPw = (params.newPassword ?? '').trim();
  if (nextPw.length < 6) {
    return { ok: false, error: 'New password must be at least 6 characters.' };
  }
  const newSalt = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  accounts[email] = {
    ...record,
    salt: newSalt,
    passwordHash: await hashSecret(nextPw, newSalt),
  };
  saveLocalAccounts(accounts);
  return { ok: true, message: `Password updated for ${email}. You can sign in now.` };
}

export async function signOutAccount(): Promise<{
  workspaceState: SystemDemoState;
  direction: VisualDirectionId;
}> {
  if (isSupabaseConfigured && supabase) {
    try {
      await supabase.auth.signOut();
    } catch {
      // ignore network errors on sign out
    }
  }
  saveActiveAuthSession(null);
  return {
    workspaceState: loadPersistedState(null),
    direction: loadPersistedDirection(null),
  };
}

export async function deleteLocalAccount(rawEmail: string): Promise<{
  wasActiveSession: boolean;
  guestState?: SystemDemoState;
  guestDirection?: VisualDirectionId;
}> {
  const email = normalizeAccountEmail(rawEmail);
  const accounts = loadLocalAccounts();
  delete accounts[email];
  saveLocalAccounts(accounts);

  if (typeof window !== 'undefined') {
    window.localStorage.removeItem(getStateKeyForEmail(email));
    window.localStorage.removeItem(getDirectionKeyForEmail(email));
  }

  const current = getActiveAuthSession();
  const wasActiveSession = current?.email === email;
  if (wasActiveSession) {
    const guest = await signOutAccount();
    return {
      wasActiveSession: true,
      guestState: guest.workspaceState,
      guestDirection: guest.direction,
    };
  }
  return { wasActiveSession: false };
}

export { createInitialDemoState };
