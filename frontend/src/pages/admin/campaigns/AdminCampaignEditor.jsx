import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Layers, Save, Upload } from 'lucide-react';
import { api, toFormData } from '../../../api/client.js';
import { useApi } from '../../../hooks/useApi.js';
import { useToast } from '../../../context/ToastContext.jsx';
import { PageHeader } from '../../../components/ui/Misc.jsx';
import { AsyncBlock, Spinner } from '../../../components/ui/States.jsx';
import { Checkbox, Input, Select, Textarea } from '../../../components/ui/Field.jsx';
import { toDateInput } from '../../../utils/format.js';

const EMPTY = {
  name: '', category: '', description: '', targetMarket: '', marketDemand: '', salesHistory: '', image: '',
  sellingPrice: '', retailPrice: '', units: '', 
  minInvestment: '', maxInvestment: '', fundingTarget: '', maxFunding: '', startDate: '', closingDate: '', durationDays: '',
  returnPct: '', returnType: 'flat', compounding: false, eligibleCurrencies: 'USD', perMemberLimit: '',
  refundIfTargetMissed: true, extensionAllowed: false, maxExtensionDays: '', riskDisclosure: '', agreementTemplate: '', changeReason: '', fundedPercentOverride: '', acceptInvestments: true,
};

/**
 * Create / edit. On a live campaign, edits to material terms become a change request that Super Admin approves;
 * existing investors keep their original accepted agreement and are notified (spec §11).
 */
export default function AdminCampaignEditor() {
  const { id } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const meta = useApi(() => api.get('/admin/campaigns/meta'), []);
  const existing = useApi(() => (id ? api.get(`/admin/campaigns/${id}`) : Promise.resolve(null)), [id]);
  const [f, setF] = useState(EMPTY);
  const [img, setImg] = useState(null);
  const [busy, setBusy] = useState(false);
  const live = existing.data?.campaign && !['draft', 'rejected'].includes(existing.data.campaign.status);

  useEffect(() => {
    const c = existing.data?.campaign;
    if (!c) { if (!id) setF((x) => ({ ...x, agreementTemplate: meta.data?.defaultAgreement || x.agreementTemplate, riskDisclosure: meta.data?.defaultRisk || x.riskDisclosure })); return; }
    setF({ ...EMPTY, ...c, sellingPrice: c.sellingPrice ?? '', retailPrice: c.retailPrice ?? '', units: c.units ?? '', category: c.category?._id || c.category, startDate: toDateInput(c.startDate), closingDate: toDateInput(c.closingDate), eligibleCurrencies: (c.eligibleCurrencies || []).join(', '), changeReason: '', fundedPercentOverride: c.fundedPercentOverride ?? '', acceptInvestments: c.acceptInvestments !== false,
});
  }, [existing.data, meta.data, id]);

  const set = (k) => (e) => setF({ ...f, [k]: e?.target ? e.target.value : e });
  const num = (k) => (e) => setF({ ...f, [k]: e.target.value.replace(/[^\d.]/g, '') });

  const save = async () => {
    setBusy(true);
    try {
      const body = { ...f, eligibleCurrencies: f.eligibleCurrencies.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean) };
      ['minInvestment', 'maxInvestment', 'fundingTarget', 'maxFunding', 'durationDays', 'returnPct', 'perMemberLimit', 'maxExtensionDays'].forEach((k) => { body[k] = body[k] === '' ? undefined : Number(body[k]); });
      ['sellingPrice', 'retailPrice', 'units'].forEach((k) => { body[k] = body[k] === '' || body[k] == null ? null : Number(body[k]); });
      body.fundedPercentOverride = f.fundedPercentOverride === '' || f.fundedPercentOverride == null
    ? null
    : Number(f.fundedPercentOverride);

    body.acceptInvestments = f.acceptInvestments !== false;

[
  '_id',
  'raised',
  'status',
  'createdAt',
  'updatedAt',
  'investorCount',
  'agreementVersion',
  'pendingChange',
  'flagged',
  '__v',
].forEach((k) => delete body[k]);
      const payload = img ? toFormData({ ...body, imageFile: img }) : body;
      const r = id ? await api.patch(`/admin/campaigns/${id}`, payload) : await api.post('/admin/campaigns', payload);
      toast.success(r.message || 'Saved');
      nav(`/admin/campaigns/${r.campaign._id}`);
    } catch (e) { toast.error(e); } finally { setBusy(false); }
  };

  return (
    <div>
      <PageHeader icon={Layers} title={id ? 'Edit campaign' : 'New campaign'} subtitle={live ? 'This campaign is live. Material changes will be submitted for Super Admin approval and investors notified.' : 'Drafts can be edited freely, then submitted for approval.'}
        actions={<button className="btn-gold" onClick={save} disabled={busy}>{busy ? <Spinner className="h-4 w-4 text-current" /> : <Save className="h-4 w-4" />}{live ? 'Submit change' : 'Save'}</button>} />
      <AsyncBlock loading={meta.loading || existing.loading} error={meta.error || existing.error}>
        <div className="grid gap-6 xl:grid-cols-2">
          <section className="card card-pad space-y-3">
            <h3 className="text-lg font-bold">Basics</h3>
            <Input label="Campaign name" value={f.name} onChange={set('name')} />
            <Select label="Category" value={f.category} onChange={set('category')} placeholder="Select" options={(meta.data?.categories || []).map((c) => ({ value: c._id, label: c.name }))} />
            <Textarea label="Description" value={f.description} onChange={set('description')} />
            <div className="grid gap-3 sm:grid-cols-2"><Input label="Target market" value={f.targetMarket} onChange={set('targetMarket')} /><Input label="Market demand" value={f.marketDemand} onChange={set('marketDemand')} /></div>
              <div className="grid gap-3 sm:grid-cols-3">
              <Input label="Selling price (USD)" value={f.sellingPrice} onChange={num('sellingPrice')} hint="What it sells for, e.g. on Amazon" />
              <Input label="Retail price (USD)" value={f.retailPrice} onChange={num('retailPrice')} hint="Optional RRP, shown crossed out if higher" />
              <Input label="Units in batch" value={f.units} onChange={(e) => setF({ ...f, units: e.target.value.replace(/\D/g, '') })} hint="e.g. 2400" />
            </div>
            <Textarea label="Sales history (evidence-based)" value={f.salesHistory} onChange={set('salesHistory')} />
            <div className="flex items-center gap-3">
              {(img || f.image) && <img src={img ? URL.createObjectURL(img) : f.image} alt="" className="h-16 w-24 rounded-xl object-cover" />}
              <label className="btn-outline btn-sm cursor-pointer"><Upload className="h-4 w-4" />Image<input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => setImg(e.target.files?.[0] || null)} /></label>
              <Input className="flex-1" placeholder="…or image URL" value={f.image} onChange={set('image')} />
            </div>
          </section>
          <section className="card card-pad space-y-3">
            <h3 className="text-lg font-bold">Funding & return</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <Input label="Minimum investment (USD)" value={f.minInvestment} onChange={num('minInvestment')} />
              <Input label="Maximum investment (USD)" value={f.maxInvestment} onChange={num('maxInvestment')} />
              <Input label="Funding target (USD)" value={f.fundingTarget} onChange={num('fundingTarget')} />
              <Input label="Maximum funding (USD)" value={f.maxFunding} onChange={num('maxFunding')} hint="Investments continue after target until this cap or closing" />
              <Input
  className="sm:col-span-2"
  label="Funded percentage override (%)"
  value={f.fundedPercentOverride}
  onChange={num('fundedPercentOverride')}
  hint="Set the funding percentage displayed to members, from 0 to 100. Leave empty to calculate automatically from actual funds raised."
/>

<div className="sm:col-span-2">
  <label className="flex items-center justify-between gap-3">
    <span>
      <span className="block font-medium">Accept member investments</span>
      <span className="block text-sm text-gray-500">
        Allow members to invest in this campaign.
      </span>
    </span>
    <input
      type="checkbox"
      checked={f.acceptInvestments}
      onChange={(e) =>
        setF((prev) => ({
          ...prev,
          acceptInvestments: e.target.checked,
        }))
      }
    />
  </label>
</div>
              <Input label="Opening date" type="date" value={f.startDate} onChange={set('startDate')} />
              <Input label="Closing date" type="date" value={f.closingDate} onChange={set('closingDate')} />
              <Input label="Duration (days)" value={f.durationDays} onChange={num('durationDays')} />
              <Input label="Per-member limit in this campaign (USD)" value={f.perMemberLimit} onChange={num('perMemberLimit')} />
              <Input label="Fixed return (%)" value={f.returnPct} onChange={num('returnPct')} />
              <Select label="Calculation" value={f.returnType} onChange={set('returnType')} options={[{ value: 'flat', label: 'Flat over the term' }, { value: 'daily', label: 'Daily percentage' }]} />
            </div>
            <Checkbox checked={f.compounding} onChange={set('compounding')} label="Compounding (only if explicitly intended; simple interest is the default)" />
            <Input label="Eligible currencies (comma separated)" value={f.eligibleCurrencies} onChange={set('eligibleCurrencies')} />
            <Checkbox checked={f.refundIfTargetMissed} onChange={set('refundIfTargetMissed')} label="Refund investors automatically if the funding target is not reached by closing" />
            <Checkbox checked={f.extensionAllowed} onChange={set('extensionAllowed')} label="Terms permit a closing-date extension (requires approval, notice and any required consent)" />
            {f.extensionAllowed && <Input label="Maximum extension (days)" value={f.maxExtensionDays} onChange={num('maxExtensionDays')} />}
          </section>
          <section className="card card-pad space-y-3 xl:col-span-2">
            <h3 className="text-lg font-bold">Disclosures & agreement</h3>
            <p className="text-xs text-sand-500">Returns must be supported by genuine business activity. Never describe returns as guaranteed without proper legal authority. Placeholders available in the agreement: {'{{member_name}} {{member_id}} {{campaign_name}} {{amount}} {{return_pct}} {{duration_days}} {{maturity_date}} {{fee}} {{reference}}'}</p>
            <Textarea label="Risk disclosure" value={f.riskDisclosure} onChange={set('riskDisclosure')} />
            <Textarea label="Investment agreement template" value={f.agreementTemplate} onChange={set('agreementTemplate')} className="[&_textarea]:min-h-[260px]" />
            {live && <Textarea label="Reason for change (optional, sent to investors)" value={f.changeReason} onChange={set('changeReason')} hint="Leave empty to send: “The campaign terms were updated.”" />}
          </section>
        </div>
      </AsyncBlock>
    </div>
  );
}
