import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, CheckCheck, FileText, Lock, Paperclip, Send, X } from 'lucide-react';
import { Avatar } from '../ui/Misc.jsx';
import { Spinner } from '../ui/States.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { formatDateTime, cn } from '../../utils/format.js';

const ACCEPT = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

/**
 * Message list + composer. viewerRole: 'member' | 'staff'. Staff can post internal notes (never shown to members).
 */
export default function ChatThread({ messages, onSend, viewerRole = 'member', disabled, disabledText, allowInternal = false }) {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const [text, setText] = useState('');
  const [files, setFiles] = useState([]);
  const [internal, setInternal] = useState(false);
  const [busy, setBusy] = useState(false);
  const end = useRef(null);

  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages.length]);

  const pick = (e) => {
    const arr = Array.from(e.target.files || []); e.target.value = '';
    if (arr.some((f) => !ACCEPT.includes(f.type) || f.size > 10 * 1024 * 1024)) { toast.error(t('support.fileHint')); return; }
    setFiles((f) => [...f, ...arr].slice(0, 4));
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!text.trim() && !files.length) return;
    setBusy(true);
    try { await onSend(text.trim(), files, internal ? { internal: true } : {}); setText(''); setFiles([]); } catch (err) { toast.error(err); } finally { setBusy(false); }
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {messages.map((m) => {
          const mine = viewerRole === 'member' ? m.senderRole === 'member' : m.senderRole !== 'member';
          if (m.system) return <p key={m._id} className="text-center text-xs text-sand-500">{m.text} · {formatDateTime(m.createdAt, i18n.language)}</p>;
          return (
            <div key={m._id} className={cn('flex gap-2', mine ? 'flex-row-reverse' : '')}>
              {!mine && <Avatar src={m.senderAvatar} name={m.senderName} size={30} />}
              <div className={cn('max-w-[80%] rounded-2xl px-4 py-2.5 text-sm', m.internal ? 'border border-dashed border-gold-500/40 bg-gold-500/10' : mine ? 'rounded-ee-sm bg-gradient-to-b from-gold-300 to-gold-500 text-ink-900' : 'rounded-es-sm bg-ink-700')}>
                {m.internal && <p className="mb-1 flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-gold-300"><Lock className="h-3 w-3" />{t('support.internalNote')}</p>}
                {!mine && <p className="mb-0.5 text-[11px] font-bold opacity-70">{m.senderName}</p>}
                {m.text && <p className="whitespace-pre-wrap break-words">{m.text}</p>}
                {m.attachments?.map((a) => (
                  a.mime?.startsWith('image/') ? <a key={a.url} href={a.url} target="_blank" rel="noreferrer"><img src={a.url} alt={a.name} className="mt-2 max-h-48 rounded-xl" /></a>
                    : <a key={a.url} href={a.url} target="_blank" rel="noreferrer" className="mt-2 flex items-center gap-2 rounded-lg bg-black/20 px-2 py-1.5 text-xs underline"><FileText className="h-4 w-4" />{a.name}</a>
                ))}
                <p className={cn('mt-1 flex items-center justify-end gap-1 text-[10px]', mine ? 'text-ink-800/70' : 'text-sand-500')}>
                  {formatDateTime(m.createdAt, i18n.language)}
                  {mine && !m.internal && (m.readAt ? <CheckCheck className="h-3.5 w-3.5" aria-label={t('support.read')} /> : <Check className="h-3.5 w-3.5" aria-label={t('support.sent')} />)}
                </p>
              </div>
            </div>
          );
        })}
        <div ref={end} />
      </div>
      {disabled ? <p className="border-t border-white/5 p-4 text-center text-sm text-sand-500">{disabledText}</p> : (
        <form onSubmit={submit} className="border-t border-white/5 p-3">
          {files.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-2">{files.map((f, i) => <span key={i} className="flex items-center gap-1 rounded-lg bg-ink-700 px-2 py-1 text-xs">{f.name}<button type="button" onClick={() => setFiles(files.filter((_, j) => j !== i))}><X className="h-3 w-3" /></button></span>)}</div>
          )}
          {allowInternal && (
            <label className="mb-2 flex items-center gap-2 text-xs text-gold-300"><input type="checkbox" className="accent-gold-500" checked={internal} onChange={(e) => setInternal(e.target.checked)} />{t('support.internalNoteStaff')}</label>
          )}
          <div className="flex items-end gap-2">
            <label className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-xl border border-white/10 text-sand-400 hover:text-gold-300" aria-label={t('support.attachFile')}><Paperclip className="h-5 w-5" /><input type="file" className="hidden" multiple accept={ACCEPT.join(',')} onChange={pick} /></label>
            <textarea rows={1} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) submit(e); }}
              placeholder={t('support.typeMessage')} className="input max-h-32 min-h-[44px] flex-1 resize-none py-2.5" maxLength={4000} />
            <button className="btn-gold h-11 w-11 shrink-0 p-0" disabled={busy} aria-label={t('support.send')}>{busy ? <Spinner className="h-4 w-4 text-current" /> : <Send className="h-5 w-5 rtl:-scale-x-100" />}</button>
          </div>
        </form>
      )}
    </div>
  );
}
