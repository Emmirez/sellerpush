import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Eye } from 'lucide-react';
import { api } from '../../api/client.js';
import { localized } from '../../i18n/index.js';
import { useSeo } from '../../hooks/useSeo.js';
import { buildCategories, buildContent, buildFaqs, englishContent, localizeCategory, localizeFaq, overlay } from '../../i18n/content.js';
import Header from '../../components/landing/Header.jsx';
import Hero from '../../components/landing/Hero.jsx';
import AmazonTicker from '../../components/landing/AmazonTicker.jsx';
import EconomicTicker from '../../components/dashboard/EconomicTicker.jsx';
import BrandMarquee from '../../components/landing/BrandMarquee.jsx';
import WinGallery from '../../components/landing/WinGallery.jsx';
import TeamVideo from '../../components/landing/TeamVideo.jsx';
import HowItWorks from '../../components/landing/HowItWorks.jsx';
import Categories from '../../components/landing/Categories.jsx';
import ProductShowcase from '../../components/landing/ProductShowcase.jsx';
import WhyChoose from '../../components/landing/WhyChoose.jsx';
import InvestmentProcess from '../../components/landing/InvestmentProcess.jsx';
import VideoTestimonials from '../../components/landing/VideoTestimonials.jsx';
import CommunityWork from '../../components/landing/CommunityWork.jsx';
import Reviews from '../../components/landing/Reviews.jsx';
import Faq from '../../components/landing/Faq.jsx';
import TakePart from '../../components/landing/TakePart.jsx';
import FinalThoughts from '../../components/landing/FinalThoughts.jsx';
import CustomSection from '../../components/landing/CustomSection.jsx';
import Footer from '../../components/landing/Footer.jsx';
import CookieConsent from '../../components/landing/CookieConsent.jsx';
import InstallApp from '../../components/landing/InstallApp.jsx';

const DEFAULT_ORDER = ['how', 'categories', 'why', 'process', 'testimonials', 'reviews', 'faq'];

/** Resolves { en, fr, ... } maps anywhere in a CMS object to the active language. */
function deepLocalize(obj, lang) {
  if (Array.isArray(obj)) return obj.map((x) => deepLocalize(x, lang));
  if (obj && typeof obj === 'object') {
    const keys = Object.keys(obj);
    if (keys.length && keys.includes('en') && keys.every((k) => k.length === 2)) return localized(obj, lang);
    return Object.fromEntries(keys.map((k) => [k, deepLocalize(obj[k], lang)]));
  }
  return obj;
}

export default function LandingPage() {
  const { t, i18n } = useTranslation();
  const [params] = useSearchParams();
  const preview = params.get('preview') === '1';
  const [remote, setRemote] = useState(null);

  useEffect(() => {
    api.get('/public/content', { preview: preview ? 1 : undefined }).then(setRemote).catch(() => setRemote({}));
  }, [preview]);

  const data = useMemo(() => {
    const r = deepLocalize(remote || {}, i18n.language);
    const sectionMap = Object.fromEntries((r.sections || []).map((s) => [s.key, s]));
    const local = buildContent(t);
    const en = englishContent();
    // CMS text wins only when the Super Admin changed it; untouched default text follows the visitor's language.
    const pick = (key) => overlay(sectionMap[key]?.data || {}, en[key], local[key]);
    const title = (key, fallbackKey) => overlay(sectionMap[key]?.data?.title, en[fallbackKey], local[fallbackKey]);
    const ordered = (r.sections?.length ? r.sections : DEFAULT_ORDER.map((key, order) => ({ key, order, visible: true })))
      .filter((s) => !['hero', 'ticker', 'footer'].includes(s.key))
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    return {
      sectionMap,
      ordered,
      hero: pick('hero'),
      how: pick('how'),
      why: pick('why'),
      process: pick('process'),
      footer: pick('footer'),
      categories: r.categories?.length ? r.categories.map((c) => localizeCategory(c, t)) : buildCategories(t),
      faqs: r.faqs?.length ? r.faqs.map((f) => localizeFaq(f, t)) : buildFaqs(t),
      testimonials: r.testimonials || [],
      reviews: r.reviews || [],
      ticker: r.ticker,
      seo: r.seo?.home || {},
      titles: {
        categories: title('categories', 'categoriesTitle'),
        testimonials: title('testimonials', 'testimonialsTitle'),
        reviews: title('reviews', 'reviewsTitle'),
        faq: title('faq', 'faqTitle'),
      },
    };
  }, [remote, i18n.language, t]);

  useSeo({ title: t('content.seoTitle'), ...data.seo });

  const visible = (key) => data.sectionMap[key]?.visible !== false;

  const renderSection = (s) => {
    if (s.visible === false) return null;
    switch (s.key) {
      case 'how': return <HowItWorks key="how" content={data.how} />;
      case 'categories': return [<ProductShowcase key="showcase" />, <Categories key="categories" title={data.titles.categories} categories={data.categories} />];
      case 'why': return <WhyChoose key="why" content={data.why} />;
      case 'process': return <InvestmentProcess key="process" content={data.process} />;
      case 'testimonials': return [<CommunityWork key="community" />, <VideoTestimonials key="testimonials" title={data.titles.testimonials} items={data.testimonials} />];
      case 'reviews': return <Reviews key="reviews" title={data.titles.reviews} items={data.reviews} />;
      case 'faq': return [<TakePart key="roles" />, <Faq key="faq" title={data.titles.faq} items={data.faqs} />, <FinalThoughts key="final" />];
      default: return s.custom ? <CustomSection key={s.key} section={s} /> : null;
    }
  };

  return (
    <div className="overflow-x-clip">
      {preview && (
        <div className="fixed inset-x-0 top-0 z-[90] flex items-center justify-center gap-2 bg-gold-500 py-1.5 text-xs font-extrabold uppercase tracking-wider text-ink-900">
          <Eye className="h-4 w-4" /> {t('content.draftPreview')}
        </div>
      )}
      <Header ticker />
      <main>
        {visible('hero') && <Hero content={data.hero} />}
        {visible('hero') && <TeamVideo />}
        {visible('hero') && <BrandMarquee />}
        {visible('hero') && <WinGallery />}
        {visible('ticker') && <AmazonTicker ticker={data.ticker} />}
        {data.ordered.map(renderSection)}
      </main>
      <Footer content={data.footer} categories={data.categories} />
      <CookieConsent />
      <InstallApp />
    </div>
  );
}
