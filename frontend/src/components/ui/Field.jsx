import { forwardRef, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { cn } from '../../utils/format.js';
import SelectControl from './Select.jsx';
import i18n from '../../i18n/index.js';

export function Field({ label, error, hint, children, className = '', htmlFor }) {
  return (
    <div className={className}>
      {label && <label className="label" htmlFor={htmlFor}>{label}</label>}
      {children}
      {error ? <p className="mt-1.5 text-xs font-medium text-loss">{error}</p> : hint ? <p className="mt-1.5 text-xs text-sand-500">{hint}</p> : null}
    </div>
  );
}

export const Input = forwardRef(function Input({ label, error, hint, className = '', icon: Icon, id, ...props }, ref) {
  const inputId = id || props.name;
  return (
    <Field label={label} error={error} hint={hint} className={className} htmlFor={inputId}>
      <div className="relative">
        {Icon && <Icon className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-sand-500" />}
        <input ref={ref} id={inputId} className={cn('input', Icon && 'ps-10', error && 'border-loss/60')} aria-invalid={!!error} {...props} />
      </div>
    </Field>
  );
});

export const PasswordInput = forwardRef(function PasswordInput({ label, error, hint, className = '', icon: Icon, id, ...props }, ref) {
  const [show, setShow] = useState(false);
  const inputId = id || props.name;
  return (
    <Field label={label} error={error} hint={hint} className={className} htmlFor={inputId}>
      <div className="relative">
                {Icon && <Icon className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-sand-500" />}
        <input ref={ref} id={inputId} type={show ? 'text' : 'password'} className={cn('input pe-11', Icon && 'ps-10', error && 'border-loss/60')} aria-invalid={!!error} {...props} />
        <button type="button" onClick={() => setShow((s) => !s)} className="absolute end-3 top-1/2 -translate-y-1/2 text-sand-500 hover:text-sand-100" aria-label={show ? i18n.t('ui.hidePassword') : i18n.t('ui.showPassword')}>
          {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
    </Field>
  );
});

export const Select = forwardRef(function Select({ label, error, hint, className = '', id, ...props }, ref) {
  const inputId = id || props.name;
  return (
    <Field label={label} error={error} hint={hint} className={className} htmlFor={inputId}>
      <SelectControl ref={ref} id={inputId} invalid={!!error} {...props} />
    </Field>
  );
});

export const Textarea = forwardRef(function Textarea({ label, error, hint, className = '', id, ...props }, ref) {
  const inputId = id || props.name;
  return (
    <Field label={label} error={error} hint={hint} className={className} htmlFor={inputId}>
      <textarea ref={ref} id={inputId} className={cn('input min-h-[110px] resize-y', error && 'border-loss/60')} {...props} />
    </Field>
  );
});

export function Switch({ checked, onChange, label, description, disabled }) {
  return (
    <label className={cn('flex cursor-pointer items-center justify-between gap-4 py-2', disabled && 'cursor-not-allowed opacity-50')}>
      <span>
        <span className="block text-sm font-semibold">{label}</span>
        {description && <span className="block text-xs text-sand-500">{description}</span>}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn('relative h-6 w-11 shrink-0 rounded-full transition', checked ? 'bg-gold-500' : 'bg-ink-600')}
      >
        <span className={cn('absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all', checked ? 'start-[1.375rem]' : 'start-0.5')} />
      </button>
    </label>
  );
}

export function Checkbox({ checked, onChange, label, className = '' }) {
  return (
    <label className={cn('flex cursor-pointer items-start gap-3 text-sm text-sand-300', className)}>
      <input type="checkbox" checked={!!checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-gold-500" />
      <span>{label}</span>
    </label>
  );
}
