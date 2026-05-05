import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { getItem, setItem, deleteItem } from './storage';
import { apiFetch } from './api';

const USER_ID_KEY = 'bloodlink_user_id';
const ROLE_CACHE_KEY = 'bloodlink_role_cache';

export interface RoleFlags {
  is_donor: boolean;
  is_recipient: boolean;
}

export interface DonorProfile {
  id: number;
  blood_group: string;
  availability: boolean;
  donation_count: number;
  last_donated_at: string | null;
  in_cooldown: boolean;
}

export type BootstrapState =
  | 'idle'
  | 'loading'
  | 'needs-role'
  | 'needs-donor-registration'
  | 'ready';

interface AuthContextValue {
  userId: string | null;
  isLoaded: boolean;
  bootstrapState: BootstrapState;
  role: RoleFlags | null;
  donor: DonorProfile | null;
  signIn: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
  setAvailability: (available: boolean) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [userId, setUserId] = useState<string | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [bootstrapState, setBootstrapState] = useState<BootstrapState>('idle');
  const [role, setRole] = useState<RoleFlags | null>(null);
  const [donor, setDonor] = useState<DonorProfile | null>(null);

  // Load persisted userId + cached role for instant first paint.
  useEffect(() => {
    (async () => {
      const [storedUserId, storedRole] = await Promise.all([
        getItem(USER_ID_KEY),
        getItem(ROLE_CACHE_KEY),
      ]);
      setUserId(storedUserId);
      if (storedRole) {
        try {
          setRole(JSON.parse(storedRole) as RoleFlags);
        } catch {
          // ignore corrupted cache
        }
      }
      setIsLoaded(true);
    })();
  }, []);

  const refresh = useCallback(async () => {
    if (!userId) {
      setBootstrapState('idle');
      setRole(null);
      setDonor(null);
      return;
    }
    setBootstrapState('loading');
    try {
      let roleFlags: RoleFlags | null = null;
      try {
        roleFlags = await apiFetch<RoleFlags>(userId, '/users/me');
      } catch {
        roleFlags = null; // 404 = unseen user
      }

      if (!roleFlags) {
        setRole(null);
        setDonor(null);
        await deleteItem(ROLE_CACHE_KEY);
        setBootstrapState('needs-role');
        return;
      }

      setRole(roleFlags);
      await setItem(
        ROLE_CACHE_KEY,
        JSON.stringify({ is_donor: roleFlags.is_donor, is_recipient: roleFlags.is_recipient }),
      );

      if (!roleFlags.is_donor && !roleFlags.is_recipient) {
        setDonor(null);
        setBootstrapState('needs-role');
        return;
      }

      if (roleFlags.is_donor) {
        try {
          const donorProfile = await apiFetch<DonorProfile>(userId, '/donors/me');
          setDonor(donorProfile);
        } catch {
          setDonor(null);
          setBootstrapState('needs-donor-registration');
          return;
        }
      } else {
        setDonor(null);
      }

      setBootstrapState('ready');
    } catch (e) {
      // network error — leave previous state, surface ready if we have cached role
      setBootstrapState(role ? 'ready' : 'idle');
      throw e;
    }
  }, [userId, role]);

  // Trigger refresh whenever userId changes (after sign-in or load).
  useEffect(() => {
    if (!isLoaded) return;
    if (userId) {
      refresh().catch(() => {});
    } else {
      setBootstrapState('idle');
      setRole(null);
      setDonor(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, isLoaded]);

  const signIn = useCallback(async (email: string) => {
    const id = `dev_${email.toLowerCase().trim().replace(/[^a-z0-9]/g, '_')}`;
    await setItem(USER_ID_KEY, id);
    setUserId(id);
  }, []);

  const signOut = useCallback(async () => {
    await Promise.all([deleteItem(USER_ID_KEY), deleteItem(ROLE_CACHE_KEY)]);
    setUserId(null);
    setRole(null);
    setDonor(null);
    setBootstrapState('idle');
  }, []);

  const setAvailability = useCallback(
    async (available: boolean) => {
      if (!userId) return;
      const previous = donor;
      // optimistic
      setDonor((d) => (d ? { ...d, availability: available } : d));
      try {
        await apiFetch(userId, '/donors/me/availability', {
          method: 'PATCH',
          body: JSON.stringify({ available }),
        });
      } catch (e) {
        setDonor(previous);
        throw e;
      }
    },
    [userId, donor],
  );

  return (
    <AuthContext.Provider
      value={{
        userId,
        isLoaded,
        bootstrapState,
        role,
        donor,
        signIn,
        signOut,
        refresh,
        setAvailability,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
