import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useAuth as useClerkAuth, useUser } from '@clerk/clerk-expo';
import { apiFetch } from './api';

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
  email: string | null;
  isLoaded: boolean;
  bootstrapState: BootstrapState;
  bootstrapError: string | null;
  role: RoleFlags | null;
  donor: DonorProfile | null;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
  setAvailability: (available: boolean) => Promise<void>;
  setRoleAfterPost: (roleFlags: RoleFlags) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { isLoaded: clerkLoaded, isSignedIn, userId, getToken, signOut: clerkSignOut } = useClerkAuth();
  const { user } = useUser();
  const email = user?.primaryEmailAddress?.emailAddress ?? null;

  const [bootstrapState, setBootstrapState] = useState<BootstrapState>('idle');
  const [bootstrapError, setBootstrapError] = useState<string | null>(null);
  const [role, setRole] = useState<RoleFlags | null>(null);
  const [donor, setDonor] = useState<DonorProfile | null>(null);

  const tokenGetter = useCallback(() => getToken(), [getToken]);

  const fetchDonorProfile = useCallback(async (): Promise<DonorProfile | null> => {
    try {
      return await apiFetch<DonorProfile>(tokenGetter, '/donors/me');
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      // 404 = donor row not yet created. Anything else (network, timeout) we
      // still want to surface so the user can retry rather than silently
      // landing on the registration screen.
      if (msg.includes('404') || /not\s*found/i.test(msg)) return null;
      throw e;
    }
  }, [tokenGetter]);

  const refresh = useCallback(async () => {
    if (!isSignedIn || !userId) {
      setBootstrapState('idle');
      setRole(null);
      setDonor(null);
      setBootstrapError(null);
      return;
    }
    setBootstrapState('loading');
    setBootstrapError(null);
    try {
      let roleFlags: RoleFlags | null = null;
      try {
        roleFlags = await apiFetch<RoleFlags>(tokenGetter, '/users/me');
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        if (msg.includes('404') || /not\s*found/i.test(msg)) {
          roleFlags = null; // unseen user — go to role selection
        } else {
          console.warn('[bootstrap] /users/me failed', msg);
          setBootstrapError(msg);
          setBootstrapState('needs-role');
          return;
        }
      }

      if (!roleFlags) {
        setRole(null);
        setDonor(null);
        setBootstrapState('needs-role');
        return;
      }

      setRole(roleFlags);

      if (!roleFlags.is_donor && !roleFlags.is_recipient) {
        setDonor(null);
        setBootstrapState('needs-role');
        return;
      }

      if (roleFlags.is_donor) {
        const donorProfile = await fetchDonorProfile();
        if (!donorProfile) {
          setDonor(null);
          setBootstrapState('needs-donor-registration');
          return;
        }
        setDonor(donorProfile);
      } else {
        setDonor(null);
      }

      setBootstrapState('ready');
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      console.warn('[bootstrap] refresh failed', msg);
      setBootstrapError(msg);
      // Drop to needs-role so the UI is at least interactive — user can retry
      // by re-selecting a role.
      setBootstrapState('needs-role');
    }
  }, [isSignedIn, userId, tokenGetter, fetchDonorProfile]);

  useEffect(() => {
    if (!clerkLoaded) return;
    if (isSignedIn && userId) {
      refresh().catch(() => {});
    } else {
      setBootstrapState('idle');
      setRole(null);
      setDonor(null);
      setBootstrapError(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clerkLoaded, isSignedIn, userId]);

  const signOut = useCallback(async () => {
    await clerkSignOut();
    setRole(null);
    setDonor(null);
    setBootstrapState('idle');
    setBootstrapError(null);
  }, [clerkSignOut]);

  const setAvailability = useCallback(
    async (available: boolean) => {
      if (!userId) return;
      const previous = donor;
      setDonor((d) => (d ? { ...d, availability: available } : d));
      try {
        await apiFetch(tokenGetter, '/donors/me/availability', {
          method: 'PATCH',
          body: JSON.stringify({ available }),
        });
      } catch (e) {
        setDonor(previous);
        throw e;
      }
    },
    [userId, donor, tokenGetter],
  );

  // Use the response from POST /users/me directly to avoid a redundant
  // GET /users/me round-trip immediately afterwards. Still fetches the donor
  // profile if the user is now a donor (since that's a separate resource).
  const setRoleAfterPost = useCallback(
    async (roleFlags: RoleFlags) => {
      setRole(roleFlags);
      setBootstrapError(null);

      if (!roleFlags.is_donor && !roleFlags.is_recipient) {
        setDonor(null);
        setBootstrapState('needs-role');
        return;
      }

      if (roleFlags.is_donor) {
        try {
          const donorProfile = await fetchDonorProfile();
          if (!donorProfile) {
            setDonor(null);
            setBootstrapState('needs-donor-registration');
            return;
          }
          setDonor(donorProfile);
        } catch (e) {
          const msg = e instanceof Error ? e.message : String(e);
          console.warn('[bootstrap] /donors/me failed', msg);
          setBootstrapError(msg);
          setBootstrapState('needs-donor-registration');
          return;
        }
      } else {
        setDonor(null);
      }

      setBootstrapState('ready');
    },
    [fetchDonorProfile],
  );

  return (
    <AuthContext.Provider
      value={{
        userId: userId ?? null,
        email,
        isLoaded: clerkLoaded,
        bootstrapState,
        bootstrapError,
        role,
        donor,
        signOut,
        refresh,
        setAvailability,
        setRoleAfterPost,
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

export function useApiToken() {
  const { getToken } = useClerkAuth();
  return useCallback(() => getToken(), [getToken]);
}
