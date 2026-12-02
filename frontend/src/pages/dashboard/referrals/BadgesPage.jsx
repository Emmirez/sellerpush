import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { Award, Gem, Lock, Medal, Trophy } from 'lucide-react';
import { api } from '../../../api/client.js';
import { useApi } from '../../../hooks/useApi.js';
import { PageHeader } from '../../../components/ui/Misc.jsx';
import { AsyncBlock } from '../../../components/ui/States.jsx';
import Money from '../../../components/ui/Money.jsx';

const TIER_STYLE = {
  Bronze: ['from-amber-700 to-amber-900', Medal], Silver: ['from-slate-300 to-slate-500', Medal], Gold: ['from-gold-300 to-gold-600', Trophy],
  Platinum: ['from-cyan-200 to-slate-400', Award], Diamond: ['from-sky-300 to-indigo-500', Gem],
};

/** Milestone tiers count verified, qualified referrals only (spec §18). */
export default function BadgesPage() {
  const { t } = useTranslation();
  const { data, loading, error, reload } = useApi(() => api.get('/referrals/badges'), []);
  const qualified = data?.qualified ?? 0;
  return (
    <div>
      <PageHeader icon={Award} title={t('nav.referralBadges')} subtitle={t('referral.badgesSub')} />
      <AsyncBlock loading={loading} error={error} onRetry={reload}>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {(data?.tiers || []).map((tier, i) => {
            const [grad, Icon] = TIER_STYLE[tier.name] || ['from-gold-300 to-gold-600', Award];
            const progress = Math.min(100, (qualified / tier.threshold) * 100);
            return (
              <motion.div key={tier.name} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.07 }} className={`card card-pad text-center ${tier.achieved ? '' : 'opacity-70'}`}>
                <div className={`mx-auto grid h-20 w-20 place-items-center rounded-full bg-gradient-to-br ${grad} text-ink-900 shadow-gold ${tier.achieved ? '' : 'grayscale'}`}>
                  {tier.achieved ? <Icon className="h-9 w-9" /> : <Lock className="h-7 w-7" />}
                </div>
                <h3 className="mt-3 text-2xl font-bold">{tier.name}</h3>
                <p className="text-sm text-sand-400">{t('referral.qualifiedCount', { count: tier.threshold })}</p>
                {tier.reward > 0 && <p className="mt-1 text-xs text-gold-300">{t('referral.reward')} <Money usd={tier.reward} localClassName="hidden" /></p>}
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-ink-600"><div className="h-full bg-gradient-to-r from-gold-300 to-gold-500" style={{ width: `${progress}%` }} /></div>
                <p className="mt-1 text-xs text-sand-500">{Math.min(qualified, tier.threshold)} / {tier.threshold}</p>
              </motion.div>
            );
          })}
        </div>
      </AsyncBlock>
    </div>
  );
}
