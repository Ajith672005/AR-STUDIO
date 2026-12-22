import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { ArrowDoodle, MarginNote, Spark, Tape, UnderlineDoodle } from './Sketches';

export default function AuthShell({ eyebrow, title, subtitle, children, footer }) {
  return (
    <div className="mx-auto grid max-w-page gap-10 px-5 py-12 sm:px-8 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16 lg:py-20">
      <aside className="relative hidden lg:block">
        <div className="sticky top-10">
          <p className="section-kicker">The studio door</p>
          <h2 className="mt-6 max-w-[13ch] font-display text-[clamp(2.4rem,4vw,3.6rem)] leading-[1.02] tracking-[-0.025em]">
            A photograph is a promise.
          </h2>
          <div className="relative mt-2 inline-block">
            <span className="font-display text-[clamp(1.6rem,2.6vw,2.1rem)] italic text-muted">AR is the part you didn’t see coming.</span>
            <UnderlineDoodle className="mt-1 h-3 w-56 text-clay/70" />
          </div>

          <div className="relative mt-14 max-w-sm">
            <div className="paper-panel relative rotate-[-1.2deg] p-5">
              <Tape className="-top-3 left-8" />
              <p className="hand text-[1.5rem] leading-snug text-[#6d5f50]">
                “I put a little film inside a poster. Now the poster hums when you point a phone at it.”
              </p>
              <p className="mt-4 text-[10px] uppercase tracking-[0.18em] text-muted">A note from the studio</p>
            </div>
            <ArrowDoodle className="absolute -right-16 -top-7 h-10 w-24 rotate-[24deg] text-clay/80" />
            <MarginNote className="absolute -right-10 -bottom-12" rotate={-4}>
              no app required ↗
            </MarginNote>
          </div>

          <div className="mt-24 flex items-center gap-3">
            <Spark className="h-5 w-5 text-clay" />
            <p className="text-[11px] uppercase tracking-[0.18em] text-muted">One picture. One video.</p>
          </div>
        </div>
      </aside>

      <section className="mx-auto w-full max-w-[520px] lg:mx-0">
        <div className="paper-panel relative p-6 sm:p-9">
          <Tape className="-top-3 right-10 rotate-2" />
          <p className="overline">{eyebrow}</p>
          <h1 className="mt-3 font-display text-[clamp(2rem,4vw,2.8rem)] leading-[1.05] tracking-[-0.025em]">{title}</h1>
          {subtitle && <p className="mt-3 text-sm leading-relaxed text-muted">{subtitle}</p>}
          <div className="mt-7">{children}</div>
        </div>
        {footer && <div className="mt-5 flex items-center justify-between gap-4 px-1 text-sm text-muted">{footer}</div>}
        <p className="mt-8 text-center text-[11px] leading-relaxed text-muted lg:text-left">
          By continuing you agree to keep the internet a little more curious.{' '}
          <Link to="/" className="link-underline inline-flex items-center gap-0.5 text-ink">
            Back to studio <ArrowUpRight size={11} />
          </Link>
        </p>
      </section>
    </div>
  );
}
