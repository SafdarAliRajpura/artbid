import { createContext, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, unwrap, setUnauthorizedHandler } from '@/lib/api';
import { reconnectSocket } from '@/lib/socket';
import { ROLES } from '@/lib/roles';

export const AuthContext = createContext(null);

const GUEST = { status: 'guest', user: null, artistProfile: null };

export function AuthProvider({ children }) {
  const [session, setSession] = useState({ status: 'loading', user: null, artistProfile: null });

  const applySession = useCallback((data) => {
    setSession({ status: 'authenticated', user: data.user, artistProfile: data.artistProfile ?? null });
  }, []);

  const clearSession = useCallback(() => setSession(GUEST), []);

  const refresh = useCallback(async () => {
    try {
      applySession(unwrap(await api.get('/auth/me')));
    } catch {
      clearSession();
    }
  }, [applySession, clearSession]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    setUnauthorizedHandler(clearSession);
    return () => setUnauthorizedHandler(null);
  }, [clearSession]);

  // When the signed-in identity changes, the socket re-handshakes with the new cookie
  const lastIdentity = useRef(undefined);
  useEffect(() => {
    if (session.status === 'loading') return;
    const identity = session.user?.id ?? null;
    if (lastIdentity.current !== undefined && lastIdentity.current !== identity) reconnectSocket();
    lastIdentity.current = identity;
  }, [session.status, session.user?.id]);

  const login = useCallback(
    async (credentials) => {
      const data = unwrap(await api.post('/auth/login', credentials));
      applySession(data);
      return data;
    },
    [applySession]
  );

  const register = useCallback(
    async (payload) => {
      const data = unwrap(await api.post('/auth/register', payload));
      applySession(data);
      return data;
    },
    [applySession]
  );

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      clearSession();
    }
  }, [clearSession]);

  const updateMe = useCallback(
    async (changes) => {
      const data = unwrap(await api.patch('/users/me', changes));
      applySession(data);
      return data;
    },
    [applySession]
  );

  const value = useMemo(
    () => ({
      ...session,
      isLoading: session.status === 'loading',
      isAuthenticated: session.status === 'authenticated',
      isArtist: session.user?.role === ROLES.ARTIST,
      isBidder: session.user?.role === ROLES.BIDDER,
      login,
      register,
      logout,
      refresh,
      updateMe,
    }),
    [session, login, register, logout, refresh, updateMe]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
