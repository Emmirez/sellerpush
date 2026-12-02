import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Check, Handshake, Info, LockKeyhole, PackageCheck, Truck, Vault } from 'lucide-react';
import { useTranslation } from 'react-i18next';

/**
 * "SellerPush Escrow — how it will work" intro, shown before the push campaign list.
 * DEMONSTRATION ONLY: escrow is not active yet. Funds are held in the member's SellerPush wallet and move to the
 * campaign when backed. Replace the wording (content.escrow in the locale files) once the escrow licence and the
 * escrow workflow are live.
 */
const STEPS = [
  { n: 1, icon: Handshake },
  { n: 2, icon: LockKeyhole },
  { n: 3, icon: Truck },
  { n: 4, icon: PackageCheck },
  { n: 5, icon: Vault },
];

/** inModal: used inside a Modal (Deposit page) — no outer frame, no "don't show again", and a "Got it" button that closes it. */
export default function EscrowIntro({ onContinue, inModal = false, onClose }) {
  const { t } = useTranslation();
  const [dontShow, setDontShow] = useState(false);
  const e = (k) => t(`content.escrow.${k}`);

  return (
    <motion.section initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className={inModal ? 'relative pb-2' : 'relative overflow-hidden rounded-[2rem] border border-gold-500/20 bg-gradient-to-b from-ink-850 to-ink-900 p-5 sm:p-8 lg:p-10'}>
      <div className="pointer-events-none absolute -top-24 start-1/2 h-64 w-[70%] -translate-x-1/2 rounded-full bg-gold-500/15 blur-[100px] rtl:translate-x-1/2" />

      <div className="relative text-center">
        {/* <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/40 bg-sky-500/10 px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.16em] text-sky-200">
          <Info className="h-3.5 w-3.5" />{e('badge')}
        </span> */}
        <h2 className="mt-4 text-3xl font-extrabold leading-tight sm:text-4xl lg:text-5xl">
          {e('title1')} <span className="gold-text">{e('title2')}</span>
        </h2>
        <div className="mx-auto mt-4 h-px w-40 bg-gradient-to-r from-transparent via-gold-400 to-transparent" />
      </div>

      {/* Demonstration notice: must stay until escrow is genuinely active */}
      {/* <div className="relative mx-auto mt-6 flex max-w-3xl gap-3 rounded-2xl border border-sky-400/30 bg-sky-500/10 p-4 text-sm leading-relaxed text-sky-100">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-sky-300" />
        <p><strong className="font-bold">{e('noticeLead')}</strong> {e('noticeText')}</p>
      </div> */}

      {/* Five steps */}
      <ol className="relative mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5 lg:gap-0">
        {STEPS.map(({ n, icon: Icon }, i) => (
          <motion.li
            key={n}
            initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + i * 0.08 }}
            className={`relative flex flex-col items-center rounded-3xl border border-gold-500/15 bg-ink-850/70 p-5 text-center lg:rounded-none lg:border-0 lg:bg-transparent lg:px-4 ${i > 0 ? 'lg:border-s lg:border-gold-500/20' : ''}`}
          >
            <span className="grid h-14 w-14 place-items-center rounded-full border-2 border-gold-400 font-display text-2xl font-extrabold text-sand-50 shadow-[0_0_24px_rgba(248,194,58,0.25)]">{n}</span>
            <h3 className="mt-4 min-h-[2.5rem] font-display text-base font-extrabold uppercase leading-tight tracking-wide text-sand-50">{e(`s${n}t`)}</h3>
            <span className="mt-4 grid h-20 w-20 place-items-center rounded-full border border-gold-500/30 bg-gradient-to-b from-gold-500/20 to-ink-900 text-gold-300">
              <Icon className="h-9 w-9" strokeWidth={1.6} />
            </span>
            <p className="mt-4 text-sm leading-relaxed text-sand-400">{e(`s${n}d`)}</p>
          </motion.li>
        ))}
      </ol>

      {inModal ? (
        <div className="relative mt-8 flex justify-center">
          <button type="button" onClick={onClose} className="btn-gold px-8 py-3.5 text-base">{e('gotIt')}</button>
        </div>
      ) : (
      <div className="relative mt-8 flex flex-col items-center gap-4">
        <label className="group flex cursor-pointer select-none items-center gap-2.5 text-sm font-semibold text-sand-300">
          <input type="checkbox" className="peer sr-only" checked={dontShow} onChange={(ev) => setDontShow(ev.target.checked)} />
          <span className="grid h-5 w-5 place-items-center rounded-md border border-gold-500/40 bg-ink-800 text-ink-900 transition peer-checked:border-gold-400 peer-checked:bg-gold-400 peer-focus-visible:ring-2 peer-focus-visible:ring-gold-400/60 [&>svg]:opacity-0 peer-checked:[&>svg]:opacity-100">
            <Check className="h-3.5 w-3.5" strokeWidth={3} />
          </span>
          {e('dontShow')}
        </label>
        <button type="button" onClick={() => onContinue(dontShow)} className="btn-gold group px-8 py-3.5 text-base">
                 {e('continue')}<ArrowRight className="h-5 w-5 transition group-hover:translate-x-1 rtl:rotate-180 rtl:group-hover:-translate-x-1" />
        </button>
      </div>
      )} 
    </motion.section>
  );
}