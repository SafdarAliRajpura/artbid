import { createContext, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, unwrap, setUnauthorizedHandler } from '@/lib/api';
import { reconnectSocket } from '@/lib/socket';
import { ROLES } from '@/lib/roles';

export const AuthContext = createContext(null);

const GUEST = { status: 'guest', user: null, artistProfile: null };
/** Long enough to ride out a free-tier cold start in a single request. */
const SESSION_TIMEOUT_MS = 60_000;
const SESSION_RECHECK_MS = 20_000;

export function AuthProvider({ children }) {
  const [session, setSession] = useState({ status: 'loading', user: null, artistProfile: null });

  const applySession = useCallback((data) => {
    // "/auth/me" answers a visitor with no session with no user: they're a guest
    if (!data?.user) return setSession(GUEST);
    setSession({ status: 'authenticated', user: data.user, artistProfile: data.artistProfile ?? null });
  }, []);

  const clearSession = useCallback(() => setSession(GUEST), []);

  const recheckTimer = useRef(null);
  const statusRef = useRef(session.status);
  statusRef.current = session.status;

  /**
   * Only a 401 means "signed out". A timeout or server error (e.g. the API cold-starting)
   * must never drop a valid session: keep the current one, or — on first load — fall back
   * to guest for now and quietly check once more shortly.
   */
  const refresh = useCallback(
    async ({ isRecheck = false } = {}) => {
      clearTimeout(recheckTimer.current);
      try {
        applySession(unwrap(await api.get('/auth/me', { timeout: SESSION_TIMEOUT_MS, retry: false })));
      } catch (error) {
        if (error.status === 401) return clearSession();
        const wasUnknown = statusRef.current === 'loading';
        setSession((current) => (current.status === 'loading' ? GUEST : current));
        if (wasUnknown && !isRecheck) {
          recheckTimer.current = setTimeout(() => refresh({ isRecheck: true }), SESSION_RECHECK_MS);
        }
      }
    },
    [applySession, clearSession]
  );

  useEffect(() => {
    refresh();
    return () => clearTimeout(recheckTimer.current);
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

  /**
   * Never throws: callers always get to navigate away. The server call (which revokes the
   * session and clears the httpOnly cookie) is retried once if the API is waking up.
   */
  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } catch (error) {
      if (error.transient) {
        await new Promise((resolve) => setTimeout(resolve, 1500));
        await api.post('/auth/logout').catch(() => {});
      }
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

  /** Account page: each returns the fresh session, which replaces the one held here. */
  const changePassword = useCallback(
    async (body) => {
      const data = unwrap(await api.post('/auth/password', body));
      applySession(data);
      return data;
    },
    [applySession]
  );

  const uploadAvatar = useCallback(
    async (file) => {
      const formData = new FormData();
      formData.append('image', file);
      const data = unwrap(await api.put('/users/me/avatar', formData, { timeout: 60_000 }));
      applySession(data);
      return data;
    },
    [applySession]
  );

  const removeAvatar = useCallback(async () => {
    const data = unwrap(await api.delete('/users/me/avatar'));
    applySession(data);
    return data;
  }, [applySession]);

  const value = useMemo(
    () => ({
      ...session,
      isLoading: session.status === 'loading',
      isAuthenticated: session.status === 'authenticated',
      isArtist: session.user?.role === ROLES.ARTIST,
      isBidder: session.user?.role === ROLES.BIDDER,
      isAdmin: session.user?.role === ROLES.ADMIN,
      login,
      register,
      logout,
      refresh,
      updateMe,
      changePassword,
      uploadAvatar,
      removeAvatar,
    }),
    [session, login, register, logout, refresh, updateMe, changePassword, uploadAvatar, removeAvatar]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
