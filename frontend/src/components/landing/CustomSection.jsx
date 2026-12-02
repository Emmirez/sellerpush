import Reveal, { SectionHeading } from './Reveal.jsx';

/** Sections added by Super Admin in the CMS (heading, text and optional image). Text is rendered as plain text. */
export default function CustomSection({ section }) {
  const d = section.data || {};
  return (
    <section id={section.key} className="mx-auto max-w-7xl scroll-mt-24 px-4 py-20 sm:px-6">
      <div className={`grid items-center gap-10 ${d.image ? 'lg:grid-cols-2' : ''}`}>
        <div>
          <SectionHeading eyebrow={d.eyebrow} title={d.title} center={!d.image} />
          {d.text && <Reveal><p className={`mt-5 whitespace-pre-line text-sand-300 ${d.image ? '' : 'mx-auto max-w-2xl text-center'}`}>{d.text}</p></Reveal>}
        </div>
        {d.image && <Reveal><img src={d.image} alt="" className="w-full rounded-3xl border border-gold-500/20 object-cover" loading="lazy" /></Reveal>}
      </div>
    </section>
  );
}
