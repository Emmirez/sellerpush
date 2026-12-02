import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Loads data from an async function with loading / error states and a reload().
 * deps re-run the request; the previous in-flight request is ignored.
 */
export function useApi(fn, deps = [], { immediate = true, initial = null } = {}) {
  const [data, setData] = useState(initial);
  const [loading, setLoading] = useState(immediate);
  const [error, setError] = useState(null);
  const seq = useRef(0);

  const run = useCallback(async () => {
    const id = ++seq.current;
    setLoading(true);
    setError(null);
    try {
      const res = await fn();
      if (id === seq.current) setData(res);
      return res;
    } catch (err) {
      if (id === seq.current && err.name !== 'AbortError') setError(err);
      return null;
    } finally {
      if (id === seq.current) setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => { if (immediate) run(); }, [run, immediate]);

  return { data, setData, loading, error, reload: run };
}

/** Wraps a mutation, exposing busy state and the last error. */
export function useAction(fn) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const exec = useCallback(async (...args) => {
    setBusy(true);
    setError(null);
    try { return await fn(...args); } catch (err) { setError(err); throw err; } finally { setBusy(false); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fn]);
  return { exec, busy, error, setError };
}
