import { useEffect } from 'react';

function setMeta(attr, key, value) {
  if (!value) return;
  let el = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!el) { el = document.createElement('meta'); el.setAttribute(attr, key); document.head.appendChild(el); }
  el.setAttribute('content', value);
}

/** Applies CMS-managed SEO fields (title, description, keywords, share image, robots). */
export function useSeo(seo = {}, { noindex = false } = {}) {
  useEffect(() => {
    if (seo.title) document.title = seo.title;
    setMeta('name', 'description', seo.description);
    setMeta('name', 'keywords', Array.isArray(seo.keywords) ? seo.keywords.join(', ') : seo.keywords);
    setMeta('property', 'og:title', seo.title);
    setMeta('property', 'og:description', seo.description);
    setMeta('property', 'og:image', seo.image);
    setMeta('name', 'twitter:card', seo.image ? 'summary_large_image' : 'summary');
    setMeta('name', 'robots', noindex ? 'noindex, nofollow' : 'index, follow');
  }, [seo.title, seo.description, seo.keywords, seo.image, noindex]);
}
