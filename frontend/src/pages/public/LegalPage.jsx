import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { api } from '../../api/client.js';
import { useApi } from '../../hooks/useApi.js';
import { localized } from '../../i18n/index.js';
import { AsyncBlock } from '../../components/ui/States.jsx';
import Header from '../../components/landing/Header.jsx';
import BackLink from '../../components/ui/BackLink.jsx';
import { formatDate } from '../../utils/format.js';

export default function LegalPage() {
  const { slug } = useParams();
  const { t, i18n } = useTranslation();
  const { data, loading, error, reload } = useApi(() => api.get(`/public/legal/${slug}`), [slug]);
  return (
    <div>
      <Header />
          <main className="mx-auto max-w-3xl px-4 pb-20 pt-28 sm:px-6">
        <BackLink to="/" className="mb-6">{t('nav.backToSite')}</BackLink>
        <AsyncBlock  loading={loading} error={error} onRetry={reload} empty={!data?.page} emptyProps={{ title: t('public.pageNotFound') }}>
          <h1 className="text-5xl font-extrabold">{localized(data?.page?.title, i18n.language)}</h1>
          <p className="mt-2 text-sm text-sand-500">Version {data?.page?.version} · {formatDate(data?.page?.updatedAt, i18n.language)}</p>
          <article className="mt-8 whitespace-pre-line leading-relaxed text-sand-300">{localized(data?.page?.body, i18n.language)}</article>
        </AsyncBlock>
      </main>
    </div>
  );
}
