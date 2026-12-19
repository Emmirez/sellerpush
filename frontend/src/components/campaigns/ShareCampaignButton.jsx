import { useTranslation } from 'react-i18next';
import { Share2 } from 'lucide-react';
import { useToast } from '../../context/ToastContext.jsx';
import { cn } from '../../utils/format.js';

/** Members-only share link for a campaign. Opens the phone's share sheet (WhatsApp etc.) or copies the link. */
export const campaignShareUrl = (id) => `${window.location.origin}/c/${id}`;

export default function ShareCampaignButton({ campaign, className, label = false }) {
  const { t } = useTranslation();
  const toast = useToast();
  const url = campaignShareUrl(campaign._id);

  const share = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (navigator.share) {
      try { await navigator.share({ title: campaign.name, text: t('campaign.shareText', { name: campaign.name }), url }); return; } catch (err) { if (err?.name === 'AbortError') return; }
    }
    try { await navigator.clipboard.writeText(url); toast.success(t('campaign.linkCopied')); } catch { toast.error(url); }
  };

  return (
    <button type="button" onClick={share} aria-label={t('campaign.share')} className={cn(className)}>
      <Share2 className="h-4 w-4" />{label && <span className="hidden sm:inline">{t('campaign.share')}</span>}
    </button>
  );
}