import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../api/client.js';
import { useAuth } from './AuthContext.jsx';
import { formatMoney } from '../utils/format.js';

const CurrencyContext = createContext(null);

/**
 * Exchange rates are only available to signed-in members (spec §9).
 * Rates are "units of currency per 1 USD" as stored by the API.
 */
export function CurrencyProvider({ children }) {
  const { status, user } = useAuth();
  const { i18n } = useTranslation();
  const [currencies, setCurrencies] = useState([]);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { currencies: list } = await api.get('/currencies');
      setCurrencies(list || []);
    } catch { /* keep last known */ } finally { setLoading(false); }
  }, []);

  useEffect(() => { if (status === 'authed') load(); }, [status, load]);

  const value = useMemo(() => {
    const byCode = Object.fromEntries(currencies.map((c) => [c.code, c]));
    const local = user?.preferences?.currency || 'USD';
    const localInfo = byCode[local];
    const lang = i18n.language;
    const fmt = (amount, code = 'USD', opts = {}) => formatMoney(amount, code, { lang, decimals: byCode[code]?.decimals, ...opts });
    const toLocal = (usd) => (local === 'USD' ? Number(usd || 0) : localInfo?.rate ? Number(usd || 0) * localInfo.rate : null);
    return { currencies, byCode, local, localInfo, fmt, toLocal, reload: load, loading };
  }, [currencies, user, i18n.language, load, loading]);

  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>;
}

export const useCurrency = () => useContext(CurrencyContext);
