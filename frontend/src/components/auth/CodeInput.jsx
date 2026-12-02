import { useRef } from 'react';

/** Six-box one-time code input with paste support. */
export default function CodeInput({ value = '', onChange, length = 6, autoFocus = true, disabled }) {
  const refs = useRef([]);
  const chars = value.padEnd(length, ' ').slice(0, length).split('');

  const setAt = (i, ch) => {
    const arr = chars.slice();
    arr[i] = ch || ' ';
    onChange(arr.join('').replace(/\s+$/, '').replace(/\s/g, ''));
  };

  return (
    <div className="flex justify-between gap-2" dir="ltr" onPaste={(e) => {
      const digits = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, length);
      if (digits) { e.preventDefault(); onChange(digits); refs.current[Math.min(digits.length, length - 1)]?.focus(); }
    }}>
      {chars.map((c, i) => (
        <input
          key={i}
          ref={(el) => { refs.current[i] = el; }}
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          autoFocus={autoFocus && i === 0}
          disabled={disabled}
          maxLength={1}
          aria-label={`Digit ${i + 1}`}
          value={c.trim()}
          onChange={(e) => {
            const d = e.target.value.replace(/\D/g, '').slice(-1);
            setAt(i, d);
            if (d && i < length - 1) refs.current[i + 1]?.focus();
          }}
          onKeyDown={(e) => {
            if (e.key === 'Backspace' && !c.trim() && i > 0) refs.current[i - 1]?.focus();
          }}
          className="h-14 w-full min-w-0 rounded-xl border border-gold-500/25 bg-ink-900 text-center font-display text-2xl font-bold text-gold-200 focus:border-gold-400 focus:outline-none focus:ring-2 focus:ring-gold-500/20"
        />
      ))}
    </div>
  );
}
