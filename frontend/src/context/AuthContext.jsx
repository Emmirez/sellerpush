import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, onUnauthorized } from '../api/client.js';
import i18n, { applyDocumentLanguage } from '../i18n/index.js';

const AuthContext = createContext(null);

function readGuestLang() {
  try { return localStorage.getItem('sp_guest_lang') || 'en'; } catch { return 'en'; }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState('loading');

  const applyLang = useCallback((lang) => {
    const l = applyDocumentLanguage(lang || 'en');
    if (i18n.language !== l) i18n.changeLanguage(l);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const { user: u } = await api.get('/auth/me');
      setUser(u);
      setStatus('authed');
      applyLang(u?.preferences?.language);
      return u;
    } catch {
      setUser(null);
      setStatus('anon');
      applyLang(readGuestLang());
      return null;
    }
  }, [applyLang]);

  useEffect(() => { refresh(); }, [refresh]);

  useEffect(() => onUnauthorized(() => { setUser(null); setStatus('anon'); }), []);

  const signedIn = useCallback((u) => {
    setUser(u);
    setStatus('authed');
    applyLang(u?.preferences?.language);
  }, [applyLang]);

  const logout = useCallback(async () => {
    try { await api.post('/auth/logout'); } catch { /* session may already be gone */ }
    setUser(null);
    setStatus('anon');
  }, []);

  const updatePreferences = useCallback(async (patch) => {
    const { user: u } = await api.patch('/account/preferences', patch);
    setUser(u);
    if (patch.language) applyLang(patch.language);
    return u;
  }, [applyLang]);

  // Switch instantly, then save: signed-in members keep the choice on their account, guests on this browser.
  const setLanguage = useCallback(async (lang) => {
    const previous = i18n.language;
    applyLang(lang);
    try { localStorage.setItem('sp_guest_lang', lang); } catch { /* ignore */ }
    if (!user) return null;
    try {
      return await updatePreferences({ language: lang });
    } catch (err) {
      applyLang(previous);
      throw err;
    }
  }, [user, updatePreferences, applyLang]);

  const value = useMemo(() => {
    const isAdmin = !!user && ['super_admin', 'admin'].includes(user.role);
    const isSuper = user?.role === 'super_admin';
    const can = (perm) => isSuper || (isAdmin && (user.permissions || []).includes(perm));
    const restricted = (r) => (user?.restrictions || []).includes(r);
    return { user, status, setUser, refresh, signedIn, logout, updatePreferences, setLanguage, isAdmin, isSuper, can, restricted };
  }, [user, status, refresh, signedIn, logout, updatePreferences, setLanguage]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
