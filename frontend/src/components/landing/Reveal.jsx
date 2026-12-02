import { motion, useReducedMotion } from 'framer-motion';

/** Scroll-reveal wrapper. Honours prefers-reduced-motion. */
export default function Reveal({ children, delay = 0, y = 24, className = '', as = 'div' }) {
  const reduce = useReducedMotion();
  const M = motion[as];
  return (
    <M
      className={className}
      initial={reduce ? false : { opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </M>
  );
}

export function SectionHeading({ eyebrow, title, subtitle, center = true }) {
  return (
    <Reveal className={center ? 'mx-auto max-w-2xl text-center' : 'max-w-2xl'}>
      {eyebrow && <p className={`eyebrow mb-3 ${center ? 'justify-center' : ''}`}>{eyebrow}</p>}
      <h2 className="text-4xl font-extrabold leading-[1.05] sm:text-5xl">{title}</h2>
      {subtitle && <p className="mt-4 text-base text-sand-400">{subtitle}</p>}
    </Reveal>
  );
}
