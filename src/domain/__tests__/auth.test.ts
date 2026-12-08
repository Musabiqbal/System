import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  deleteLocalAccount,
  getActiveAuthSession,
  isValidEmailAddress,
  listSavedAccountEmails,
  loadPersistedDirection,
  loadPersistedState,
  resetEmailAccountPassword,
  savePersistedState,
  signInWithEmailAccount,
  signOutAccount,
  signUpWithEmailAccount,
} from '../../db/storageRepository';

function installMemoryStorage() {
  const store = new Map<string, string>();
  const mockLocalStorage = {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => {
      store.set(k, String(v));
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => {
      store.clear();
    },
  };
  vi.stubGlobal('window', {
    localStorage: mockLocalStorage,
  });
}

describe('Email Sign-In, Default Theme & Per-Account Persistence', () => {
  beforeEach(() => {
    installMemoryStorage();
  });

  it('starts clean with Inventive Field Zine default and prevents duplicate signups', async () => {
    expect(isValidEmailAddress('user@example.com')).toBe(true);
    expect(isValidEmailAddress('not-an-email')).toBe(false);

    expect(loadPersistedDirection()).toBe('zine_collage_tech');
    expect(loadPersistedState().unlockedThemes).toEqual(['zine_collage_tech']);
    expect(loadPersistedState().isDemoData).toBe(false);

    const invalid = await signUpWithEmailAccount({
      email: 'bad-email',
      password: 'secret123',
      displayName: 'Alex',
    });
    expect(invalid.ok).toBe(false);

    const created = await signUpWithEmailAccount({
      email: 'alex@example.com',
      password: 'password123',
      displayName: 'Alex',
    });
    expect(created.ok).toBe(true);
    expect(created.session?.email).toBe('alex@example.com');
    expect(created.direction).toBe('zine_collage_tech');
    expect(created.workspaceState?.player.callsign).toBe('Alex');

    const dup = await signUpWithEmailAccount({
      email: 'ALEX@example.com',
      password: 'password123',
    });
    expect(dup.ok).toBe(false);
  });

  it('isolates accounts, supports password reset, and restores progress on Sign In', async () => {
    await signUpWithEmailAccount({
      email: 'one@example.com',
      password: 'pass-user-1',
      displayName: 'UserOne',
    });

    const modified = {
      ...loadPersistedState('one@example.com'),
      focusMinutesTotal: 90,
    };
    savePersistedState(modified, 'one@example.com');

    // Signing out switches back cleanly to clean guest workspace
    const signedOut = await signOutAccount();
    expect(getActiveAuthSession()).toBeNull();
    expect(signedOut.workspaceState.focusMinutesTotal).toBe(0);
    expect(signedOut.direction).toBe('zine_collage_tech');

    // Wrong password rejects
    const badLogin = await signInWithEmailAccount({
      email: 'one@example.com',
      password: 'wrong-password',
    });
    expect(badLogin.ok).toBe(false);

    // Password reset works cleanly
    const reset = await resetEmailAccountPassword({
      email: 'one@example.com',
      newPassword: 'new-password-1',
    });
    expect(reset.ok).toBe(true);

    // Second user gets their own isolated workspace
    await signUpWithEmailAccount({
      email: 'two@example.com',
      password: 'pass-user-2',
      displayName: 'UserTwo',
    });
    expect(loadPersistedState('two@example.com').focusMinutesTotal).toBe(0);

    // Signing back into User One with new password restores focusMinutesTotal === 90
    const loginOne = await signInWithEmailAccount({
      email: 'one@example.com',
      password: 'new-password-1',
    });
    expect(loginOne.ok).toBe(true);
    expect(loginOne.workspaceState?.focusMinutesTotal).toBe(90);

    // Deleting active local account removes it and signs out cleanly
    const delRes = await deleteLocalAccount('one@example.com');
    expect(delRes.wasActiveSession).toBe(true);
    expect(getActiveAuthSession()).toBeNull();
    expect(listSavedAccountEmails().some((a) => a.email === 'one@example.com')).toBe(false);
  });
});
