import i18n from './index.js';

/**
 * Built-in translations for the default website content.
 * The CMS stores text in English. A field that still holds the original default text is shown in the
 * visitor's language; a field the Super Admin has edited is shown exactly as written.
 */

export const CATEGORY_SLUGS = ['industrial', 'semiconductors', 'amazon-fba', 'consumer', 'agriculture', 'digital', 'manufacturing', 'wholesale'];
const CATEGORY_META = {
  industrial: ['Factory', 'photo-1581091226825-a6a2a5aee158'], semiconductors: ['Cpu', 'photo-1518770660439-4636190af475'],
  'amazon-fba': ['Package', 'photo-1523474253046-8cd2748b5fd2'], consumer: ['ShoppingBag', 'photo-1556740749-887f6717d7e4'],
  agriculture: ['Wheat', 'photo-1500937386664-56d1dfef3854'], digital: ['Cloud', 'photo-1551288049-bebda4e38f71'],
  manufacturing: ['Boxes', 'photo-1565043666747-69f6646db940'], wholesale: ['Globe2', 'photo-1586528116311-ad8dd3c8310d'],
};
const img = (id) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=900&q=70`;

/** Older default answers that were seeded by the API before the wording above; still treated as default text. */
const LEGACY_EN = {
  'content.faq.a2': [
    'Expected returns depend on actual sales performance and other business factors, however your capital is protected. SellerPush wallet balances are independently escrow-protected and insured. Settlements are calculated from the campaign’s approved financial records.',
  ],
  'content.faq.a4': ['Identity verification (KYC) is required before your first withdrawal.'],
  'content.faq.a5': ['Within 48 hours of confirming, eligible investments can be cancelled and your principal is returned. After that you can request cancellation for manual review.'],
};

export function buildContent(t) {
  const c = (k) => t(`content.${k}`);
  return {
    hero: {
      eyebrow: c('hero.eyebrow'), title: c('hero.title'), text: c('hero.text'), primaryCta: c('hero.primaryCta'), secondaryCta: c('hero.secondaryCta'), media: '/Herovideo.mp4',
           // The first stat is shown as the large featured card.
      stats: [
        { icon: 'HandCoins', label: c('hero.statPaid'), prefix: '$', value: 370, suffix: 'm+' },
        { icon: 'TrendingUp', label: c('hero.statGrowth'), value: 67, suffix: '%' },
        { icon: 'LayoutGrid', label: c('hero.statCategories'), value: 30, suffix: '+' },
        { icon: 'Languages', label: c('hero.statLanguages'), value: 17, suffix: '' },
        { icon: 'Undo2', label: c('hero.statCoolingOff'), value: 48, suffix: 'h' },
      ],
    },
    how: {
      title: c('how.title'), subtitle: c('how.subtitle'),
      steps: [['UserPlus', 1], ['Wallet', 2], ['Rocket', 3]].map(([icon, n]) => ({ icon, title: c(`how.s${n}Title`), text: c(`how.s${n}Text`) })),
    },
    why: {
      title: c('why.title'), subtitle: c('why.subtitle'),
      items: ['BookOpenCheck', 'ShieldCheck', 'FileSignature', 'Undo2', 'Languages', 'Headset'].map((icon, i) => ({ icon, title: c(`why.i${i + 1}Title`), text: c(`why.i${i + 1}Text`) })),
    },
    process: {
      title: c('process.title'), subtitle: c('process.subtitle'),
      steps: [1, 2, 3, 4, 5].map((n) => ({ title: c(`process.s${n}Title`), text: c(`process.s${n}Text`) })),
    },
    testimonialsTitle: c('testimonials.title'),
    reviewsTitle: c('reviews.title'),
    faqTitle: c('faq.title'),
    categoriesTitle: c('categories.title'),
    footer: { about: c('footer.about'), disclaimer: c('footer.disclaimer') },
  };
}

export const buildCategories = (t) => CATEGORY_SLUGS.map((slug) => ({
  slug, name: t(`content.cat.${slug}.name`), description: t(`content.cat.${slug}.description`), icon: CATEGORY_META[slug][0], image: img(CATEGORY_META[slug][1]),
}));
export const buildFaqs = (t) => [1, 2, 3, 4, 5, 6].map((n) => ({ q: t(`content.faq.q${n}`), a: t(`content.faq.a${n}`), published: true }));

const norm = (s) => String(s ?? '').replace(/\s+/g, ' ').replace(/[’']/g, "'").trim().toLowerCase();
const same = (a, b) => b !== undefined && norm(a) === norm(b);

/** Older English defaults (incl. wording we no longer use). CMS text equal to one of these is treated as default. */
const LEGACY_DEFAULTS = [
  'All investments involve risk. Expected returns depend on actual sales performance and other business factors, although your capital is protected. SellerPush wallet balances are independently escrow-protected and insured. Please read each campaign\'s agreement and risk disclosure before investing.',
  'Investing involves risk.Expected returns depend on actual sales performance and other business factors, although your capital is protected. SellerPush wallet balances are independently escrow-protected and insured. Read each campaign’s agreement and risk disclosure before investing.',
  'Follow what you backed, what is in escrow and what has been paid back, updated as sales are reconciled.',
  'Seven languages',
  'English, French, German, Spanish, Portuguese, Arabic and Dutch, with full right-to-left support.',
].map(norm);

/** Deep overlay: CMS values win unless they are empty or still the English default text. */
export function overlay(cms, en, local) {
  if (cms === undefined || cms === null || cms === '') return local;
  if (Array.isArray(local) || Array.isArray(cms)) {
    if (!Array.isArray(cms)) return local;
    return cms.map((item, i) => overlay(item, en?.[i], local?.[i]));
  }
  if (typeof cms === 'object') {
    if (!local || typeof local !== 'object') return cms;
    const keys = new Set([...Object.keys(local), ...Object.keys(cms)]);
    return Object.fromEntries([...keys].map((k) => [k, overlay(cms[k], en?.[k], local[k])]));
  }
  if (typeof cms === 'string' && (same(cms, en) || LEGACY_DEFAULTS.includes(norm(cms)))) return local ?? cms;
  if (typeof cms === 'number' && cms === 7 && en === 17) return local ?? en; // old "7 languages" stat
  return cms;
}

const enT = () => i18n.getFixedT('en');

/** Category from the API → shown in the active language when its text is still the default. */
export function localizeCategory(cat, t = i18n.t.bind(i18n)) {
  if (!cat) return cat;
  const slug = cat.slug || CATEGORY_SLUGS.find((s) => same(cat.name, enT()(`content.cat.${s}.name`)));
  if (!slug || !CATEGORY_SLUGS.includes(slug)) return cat;
  const e = enT();
  return {
    ...cat,
    name: same(cat.name, e(`content.cat.${slug}.name`)) ? t(`content.cat.${slug}.name`) : cat.name,
    description: same(cat.description, e(`content.cat.${slug}.description`)) ? t(`content.cat.${slug}.description`) : cat.description,
  };
}
/** Translates a category name string (e.g. on campaign cards) when it is a default category. */
export function categoryLabel(name, t = i18n.t.bind(i18n)) {
  const slug = CATEGORY_SLUGS.find((s) => same(name, enT()(`content.cat.${s}.name`)));
  return slug ? t(`content.cat.${slug}.name`) : name;
}

export function localizeFaq(f, t = i18n.t.bind(i18n)) {
  const e = enT();
  const n = [1, 2, 3, 4, 5, 6].find((i) => same(f.q, e(`content.faq.q${i}`)));
  if (!n) return f;
  const aKey = `content.faq.a${n}`;
  const aDefault = same(f.a, e(aKey)) || (LEGACY_EN[aKey] || []).some((x) => same(f.a, x));
  return { ...f, q: t(`content.faq.q${n}`), a: aDefault ? t(aKey) : f.a };
}

/** English defaults, for comparing against stored CMS text. */
export const englishContent = () => buildContent(enT());
