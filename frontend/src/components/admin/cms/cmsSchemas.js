/** Field schemas for each landing section and CMS collection. */
const title = { key: 'title', label: 'Heading' };
const subtitle = { key: 'subtitle', label: 'Subheading', type: 'textarea' };

export const SECTION_SCHEMAS = {
  hero: [{ key: 'eyebrow', label: 'Eyebrow' }, title, { key: 'text', label: 'Text', type: 'textarea' }, { key: 'primaryCta', label: 'Primary button' }, { key: 'secondaryCta', label: 'Secondary button' },
    { key: 'media', label: 'Hero image or video (default /Herovideo.mp4)', type: 'media' }, { key: 'stats', label: 'Animated statistics', type: 'list', fields: [{ key: 'icon', label: 'Icon', type: 'icon' }, { key: 'label', label: 'Label' }, { key: 'prefix', label: 'Prefix (e.g. $)' }, { key: 'value', label: 'Value', type: 'number' }, { key: 'suffix', label: 'Suffix (e.g. m+, %, +, h)' }] }],
  how: [title, subtitle, { key: 'steps', label: 'Steps', type: 'list', fields: [{ key: 'icon', label: 'Icon', type: 'icon' }, { key: 'title', label: 'Title' }, { key: 'text', label: 'Text', type: 'textarea' }] }],
  why: [title, subtitle, { key: 'items', label: 'Reasons', type: 'list', fields: [{ key: 'icon', label: 'Icon', type: 'icon' }, { key: 'title', label: 'Title' }, { key: 'text', label: 'Text', type: 'textarea' }] }],
  process: [title, subtitle, { key: 'steps', label: 'Steps', type: 'list', fields: [{ key: 'title', label: 'Title' }, { key: 'text', label: 'Text', type: 'textarea' }] }],
  categories: [title], testimonials: [title], reviews: [title], faq: [title],
  ticker: [],
  footer: [{ key: 'about', label: 'About text', type: 'textarea' }, { key: 'email', label: 'Contact email' }, { key: 'disclaimer', label: 'Risk disclaimer', type: 'textarea' }],
  custom: [{ key: 'eyebrow', label: 'Eyebrow' }, title, { key: 'text', label: 'Text', type: 'textarea' }, { key: 'image', label: 'Image', type: 'media', accept: 'image/jpeg,image/png,image/webp' }],
};

export const COLLECTIONS = {
  testimonials: {
    label: 'Video testimonials', display: (r) => `${r.name || '(unnamed)'} — ${r.location || ''}`,
    fields: [{ key: 'key', label: 'Key (test1 … test11)' }, { key: 'name', label: 'Member name' }, { key: 'location', label: 'Location' }, { key: 'text', label: 'Testimonial text', type: 'textarea' },
      { key: 'video', label: 'Video', type: 'media', accept: 'video/mp4,video/webm' }, { key: 'poster', label: 'Poster image', type: 'media', accept: 'image/jpeg,image/png,image/webp' }, { key: 'published', label: 'Published (only genuine member testimonials)', type: 'checkbox' }],
  },
  reviews: {
    label: 'Member reviews', display: (r) => `${r.name} — ${r.rating}★`,
    fields: [{ key: 'name', label: 'Member name' }, { key: 'location', label: 'Location' }, { key: 'rating', label: 'Rating', type: 'select', options: [1, 2, 3, 4, 5].map((n) => ({ value: n, label: `${n}` })) }, { key: 'text', label: 'Review', type: 'textarea' },
      { key: 'avatar', label: 'Avatar', type: 'media', accept: 'image/jpeg,image/png,image/webp' }, { key: 'published', label: 'Published (only genuine member reviews)', type: 'checkbox' }],
  },
  faqs: { label: 'FAQs', display: (r) => r.q, fields: [{ key: 'q', label: 'Question' }, { key: 'a', label: 'Answer', type: 'textarea' }, { key: 'published', label: 'Published', type: 'checkbox' }] },
  categories: {
    label: 'Categories', display: (r) => `${r.name}${r.active === false ? ' (inactive)' : ''}`,
    fields: [{ key: 'name', label: 'Name' }, { key: 'slug', label: 'Slug' }, { key: 'icon', label: 'Icon', type: 'icon' }, { key: 'image', label: 'Image', type: 'media', accept: 'image/jpeg,image/png,image/webp' }, { key: 'description', label: 'Description', type: 'textarea' }, { key: 'active', label: 'Active', type: 'checkbox' }],
  },
  ticker: {
    label: 'Amazon price ticker products', display: (r) => `${r.name} — ${r.currency || 'USD'} ${r.currentPrice}`,
    fields: [{ key: 'name', label: 'Product name' }, { key: 'category', label: 'Product category' }, { key: 'image', label: 'Thumbnail', type: 'media', accept: 'image/jpeg,image/png,image/webp' },
      { key: 'currentPrice', label: 'Current price', type: 'number' }, { key: 'previousPrice', label: 'Previous price', type: 'number' }, { key: 'currency', label: 'Currency (e.g. USD)' },
      { key: 'source', label: 'Price source', type: 'select', options: [{ value: 'manual', label: 'Manually managed' }, { value: 'provider', label: 'Authorised provider (configured on API)' }] },
      { key: 'providerProductId', label: 'Provider product ID (if provider)' }, { key: 'active', label: 'Show in ticker', type: 'checkbox' }],
  },
};

export const SEO_PAGES = [['home', 'Home'], ['register', 'Registration'], ['login', 'Sign in'], ['legal', 'Legal pages']];
export const LEGAL_PAGES = [['terms', 'Terms of Service'], ['privacy', 'Privacy Policy'], ['risk', 'Risk Disclosure'], ['cookies', 'Cookie Policy']];
