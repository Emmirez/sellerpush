import { Facebook, Mail, MessageCircle, Send } from 'lucide-react';
import { CopyButton } from '../ui/Misc.jsx';
import { useTranslation } from 'react-i18next';

/** WhatsApp, Facebook, Telegram, email and copy link. */
export default function ShareButtons({ url, text = '' }) {
  const { t } = useTranslation();
  const u = encodeURIComponent(url);
  const tx = encodeURIComponent(text);
  const links = [
    { label: 'WhatsApp', icon: MessageCircle, href: `https://wa.me/?text=${tx}%20${u}`, cls: 'hover:text-[#25D366]' },
    { label: 'Facebook', icon: Facebook, href: `https://www.facebook.com/sharer/sharer.php?u=${u}`, cls: 'hover:text-[#1877F2]' },
    { label: 'Telegram', icon: Send, href: `https://t.me/share/url?url=${u}&text=${tx}`, cls: 'hover:text-[#29A9EB]' },
    { label: t('ui.email'), icon: Mail, href: `mailto:?subject=${tx}&body=${tx}%0A${u}`, cls: 'hover:text-gold-300' },
  ];
  return (
    <div className="flex flex-wrap items-center gap-2">
      {links.map((l) => (
        <a key={l.label} href={l.href} target="_blank" rel="noreferrer noopener" className={`flex items-center gap-1.5 rounded-xl border border-white/10 px-3 py-2 text-xs font-bold text-sand-300 transition hover:border-white/20 ${l.cls}`}>
          <l.icon className="h-4 w-4" />{l.label}
        </a>
      ))}
      <CopyButton text={url} label={t('ui.copyLink')} className="rounded-xl border border-white/10 px-3 py-2" />
    </div>
  );
}
