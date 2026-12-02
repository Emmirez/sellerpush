import { useEffect, useRef, useState } from 'react';
import { Spinner } from './States.jsx';

/**
 * Button for actions that call the server. While onClick's promise runs it shows the spinner
 * (and "Processing…" / busyLabel via the .btn busy style in index.css) and ignores further clicks.
 */
export default function AsyncButton({ onClick, children, className = 'btn-gold', disabled, busyLabel, type = 'button', ...rest }) {
  const [busy, setBusy] = useState(false);
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);

  const run = async (e) => {
    if (busy) return;
    setBusy(true);
    try { await onClick?.(e); } finally { if (alive.current) setBusy(false); }
  };

  return (
    <button type={type} className={className} disabled={disabled || busy} aria-busy={busy} data-busy-label={busyLabel} onClick={run} {...rest}>
      {busy && <Spinner className="h-4 w-4 text-current" />}
      {children}
    </button>
  );
}