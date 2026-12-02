import { useEffect, useState } from 'react';
import { Eye, FileText, History, Rocket, RotateCcw, Save } from 'lucide-react';
import { api } from '../../../api/client.js';
import { useApi } from '../../../hooks/useApi.js';
import { useAuth } from '../../../context/AuthContext.jsx';
import { useToast } from '../../../context/ToastContext.jsx';
import { PageHeader, Tabs } from '../../../components/ui/Misc.jsx';
import { AsyncBlock, Spinner } from '../../../components/ui/States.jsx';
import { Input, Textarea } from '../../../components/ui/Field.jsx';
import ConfirmDialog from '../../../components/ui/ConfirmDialog.jsx';
import SectionsEditor from '../../../components/admin/cms/SectionsEditor.jsx';
import CollectionEditor from '../../../components/admin/cms/CollectionEditor.jsx';
import MediaInput from '../../../components/admin/cms/MediaInput.jsx';
import { COLLECTIONS, LEGAL_PAGES, SEO_PAGES } from '../../../components/admin/cms/cmsSchemas.js';
import { formatDateTime } from '../../../utils/format.js';

function Seo({ canEdit }) {
  const toast = useToast();
  const { data, loading, error, reload } = useApi(() => api.get('/admin/cms/seo'), []);
  const [seo, setSeo] = useState({});
  useEffect(() => { if (data) setSeo(data.seo || {}); }, [data]);
  const set = (page, k, v) => setSeo({ ...seo, [page]: { ...(seo[page] || {}), [k]: v } });
  const save = async () => { try { await api.put('/admin/cms/seo', { seo }); toast.success('SEO saved to draft'); } catch (e) { toast.error(e); } };
  return (
    <AsyncBlock loading={loading} error={error} onRetry={reload}>
      <div className="grid gap-4 lg:grid-cols-2">
        {SEO_PAGES.map(([k, label]) => (
          <section key={k} className="card card-pad space-y-3">
            <h3 className="text-lg font-bold">{label}</h3>
            <Input label="Page title" value={seo[k]?.title || ''} onChange={(e) => set(k, 'title', e.target.value)} hint={`${(seo[k]?.title || '').length}/60`} />
            <Textarea label="Meta description" value={seo[k]?.description || ''} onChange={(e) => set(k, 'description', e.target.value)} hint={`${(seo[k]?.description || '').length}/160`} />
            <Input label="Keywords (comma separated)" value={seo[k]?.keywords || ''} onChange={(e) => set(k, 'keywords', e.target.value)} />
            <Input label="URL slug" value={seo[k]?.slug || ''} onChange={(e) => set(k, 'slug', e.target.value.replace(/[^a-z0-9-/]/gi, '').toLowerCase())} />
            <MediaInput label="Social sharing image" value={seo[k]?.image} onChange={(v) => set(k, 'image', v)} accept="image/jpeg,image/png,image/webp" />
          </section>
        ))}
      </div>
      {canEdit && <button className="btn-gold mt-4" onClick={save}><Save className="h-4 w-4" />Save SEO</button>}
    </AsyncBlock>
  );
}

function Legal({ canEdit }) {
  const toast = useToast();
  const [slug, setSlug] = useState('terms');
  const { data, loading, error, reload } = useApi(() => api.get(`/admin/cms/legal/${slug}`), [slug]);
  const [page, setPage] = useState({ title: '', body: '' });
  useEffect(() => { if (data) setPage({ title: data.page?.title || '', body: data.page?.body || '' }); }, [data]);
  const save = async () => { try { await api.put(`/admin/cms/legal/${slug}`, page); toast.success('Saved to draft'); reload(); } catch (e) { toast.error(e); } };
  return (
    <div>
      <Tabs className="mb-4 w-fit" tabs={LEGAL_PAGES.map(([value, label]) => ({ value, label }))} value={slug} onChange={setSlug} />
      <AsyncBlock loading={loading} error={error} onRetry={reload}>
        <section className="card card-pad space-y-3">
          <p className="text-xs text-sand-500">Published version v{data?.page?.version || 0}. Have legal counsel review these pages before accepting real customer funds.</p>
          <Input label="Title" value={page.title} onChange={(e) => setPage({ ...page, title: e.target.value })} />
          <Textarea label="Body (plain text)" value={page.body} onChange={(e) => setPage({ ...page, body: e.target.value })} className="[&_textarea]:min-h-[380px]" />
          {canEdit && <button className="btn-gold" onClick={save}><Save className="h-4 w-4" />Save draft</button>}
        </section>
      </AsyncBlock>
    </div>
  );
}

function Versions({ canPublish, onRestored }) {
  const toast = useToast();
  const { data, loading, error, reload } = useApi(() => api.get('/admin/cms/versions'), []);
  const [restore, setRestore] = useState(null);
  const [busy, setBusy] = useState(false);
  const doRestore = async () => { setBusy(true); try { await api.post(`/admin/cms/versions/${restore._id}/restore`); toast.success('Version restored to draft. Publish to make it live.'); setRestore(null); onRestored(); } catch (e) { toast.error(e); } finally { setBusy(false); } };
  return (
    <AsyncBlock loading={loading} error={error} onRetry={reload} empty={!data?.versions?.length} emptyProps={{ icon: History, title: 'No published versions yet' }}>
      <div className="card overflow-x-auto"><table className="table-base"><thead><tr><th>Version</th><th>Published</th><th>Author</th><th>Note</th><th /></tr></thead>
        <tbody>{data?.versions?.map((v) => <tr key={v._id}><td className="font-bold">v{v.version}</td><td>{formatDateTime(v.publishedAt)}</td><td>{v.authorName}</td><td className="whitespace-normal text-xs">{v.note}</td>
          <td>{canPublish && <button className="btn-ghost btn-sm" onClick={() => setRestore(v)}><RotateCcw className="h-4 w-4" />Restore</button>}</td></tr>)}</tbody></table></div>
      <ConfirmDialog open={!!restore} onClose={() => setRestore(null)} onConfirm={doRestore} busy={busy} title={`Restore v${restore?.version}?`} message="This replaces the current draft. The live site does not change until you publish." />
    </AsyncBlock>
  );
}

/** Landing page CMS with drafts, preview, publishing and version history (spec §27). */
export default function AdminCms() {
  const toast = useToast();
  const { isSuper, can } = useAuth();
  const canEdit = isSuper || can('cms.edit');
  const canPublish = isSuper || can('cms.publish');
  const [tab, setTab] = useState('sections');
  const [coll, setColl] = useState('testimonials');
  const { data, loading, error, reload } = useApi(() => api.get('/admin/cms'), []);
  const [publishing, setPublishing] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const publish = async () => { setBusy(true); try { const r = await api.post('/admin/cms/publish', { note }); toast.success(`Published v${r.version}`); setPublishing(false); setNote(''); reload(); } catch (e) { toast.error(e); } finally { setBusy(false); } };

  return (
    <div>
      <PageHeader icon={FileText} title="Content & SEO" subtitle={data?.hasUnpublished ? 'You have unpublished draft changes.' : 'Draft matches the live site.'}
        actions={<><a href="/?preview=1" target="_blank" rel="noreferrer" className="btn-outline btn-sm"><Eye className="h-4 w-4" />Preview draft</a>{canPublish && <button className="btn-gold btn-sm" onClick={() => setPublishing(true)}><Rocket className="h-4 w-4" />Publish</button>}</>} />
      <Tabs className="mb-5 w-fit" value={tab} onChange={setTab} tabs={[{ value: 'sections', label: 'Sections' }, { value: 'collections', label: 'Collections' }, { value: 'seo', label: 'SEO' }, { value: 'legal', label: 'Legal pages' }, { value: 'versions', label: 'Versions' }]} />
      {tab === 'sections' && <AsyncBlock loading={loading} error={error} onRetry={reload}><SectionsEditor sections={data?.draft?.sections} onSaved={reload} canEdit={canEdit} /></AsyncBlock>}
      {tab === 'collections' && (<><Tabs className="mb-4 w-fit" value={coll} onChange={setColl} tabs={Object.entries(COLLECTIONS).map(([value, c]) => ({ value, label: c.label }))} /><CollectionEditor key={coll} name={coll} canEdit={canEdit} /></>)}
      {tab === 'seo' && <Seo canEdit={canEdit} />}
      {tab === 'legal' && <Legal canEdit={canEdit} />}
      {tab === 'versions' && <Versions canPublish={canPublish} onRestored={reload} />}
      <ConfirmDialog open={publishing} onClose={() => setPublishing(false)} onConfirm={publish} busy={busy} title="Publish content" confirmLabel="Publish" message="The current draft (sections, SEO and legal pages) becomes live and is saved as a new version.">
        <Input label="Version note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
      </ConfirmDialog>
    </div>
  );
}
