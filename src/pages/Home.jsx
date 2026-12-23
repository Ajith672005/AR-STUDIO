import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Camera, Play, QrCode, Sparkles } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { Button } from '../components/Button';
import {
  ArrowDoodle,
  FrameDoodle,
  MarginNote,
  PhoneScanDoodle,
  PlayDoodle,
  QrDoodle,
  Spark,
  Squiggle,
  Tape,
} from '../components/Sketches';

const STEPS = [
  {
    number: '01',
    title: 'Upload an image.',
    description: 'A poster, a print, a photograph. Anything with a little texture and character.',
    Doodle: FrameDoodle,
  },
  {
    number: '02',
    title: 'Add its video.',
    description: 'The scene that lives behind the picture. Drop it in, frame it, and let MindAR bind the two.',
    Doodle: PlayDoodle,
  },
  {
    number: '03',
    title: 'Share your AR experience.',
    description: 'One link. One QR code. No app to download — just a camera and a curious pair of eyes.',
    Doodle: QrDoodle,
  },
];

function StudioPreview() {
  return (
    <div className="relative mx-auto mt-14 max-w-[900px] px-1">
      <div className="paper-panel relative p-4 sm:p-6">
        <Tape className="-top-3 left-1/2 -translate-x-1/2 rotate-1" />
        <div className="flex flex-wrap items-end justify-between gap-2 px-1 sm:px-2">
          <div>
            <p className="overline">The studio desk</p>
            <h2 className="mt-1 font-display text-[1.6rem] sm:text-[1.9rem]">Create an experience</h2>
          </div>
          <MarginNote className="hidden pb-1 sm:block" rotate={-3}>
            two little files →
          </MarginNote>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <Link
            to="/create"
            className="group dashed-box flex min-h-[150px] flex-col items-center justify-center px-4 py-7 text-center transition-colors hover:border-clay hover:bg-[#fdf7e9]"
          >
            <FrameDoodle className="h-9 w-11 text-[#b7a48c] transition-colors group-hover:text-clay" />
            <span className="mt-2 font-display text-lg">Your image</span>
            <span className="mt-0.5 text-xs text-muted">Drop image here</span>
          </Link>
          <Link
            to="/create"
            className="group dashed-box flex min-h-[150px] flex-col items-center justify-center px-4 py-7 text-center transition-colors hover:border-clay hover:bg-[#fdf7e9]"
          >
            <PlayDoodle className="h-9 w-11 text-[#b7a48c] transition-colors group-hover:text-clay" />
            <span className="mt-2 font-display text-lg">Your video</span>
            <span className="mt-0.5 text-xs text-muted">Drop video here</span>
          </Link>
        </div>

        <Link
          to="/create"
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-[4px] border border-[#ddd45f] bg-sun px-4 py-3.5 text-sm font-medium transition-colors hover:bg-[#efe66a]"
        >
          Create my AR experience <ArrowUpRight size={15} />
        </Link>
        <p className="mt-3 text-center text-[10px] uppercase tracking-[0.14em] text-muted">Small steps → big results.</p>
      </div>
      <ArrowDoodle className="absolute -right-9 -bottom-12 hidden h-10 w-24 -rotate-[24deg] text-clay/70 sm:block" />
    </div>
  );
}

export default function Home() {
  const { user } = useAuth();
  useDocumentTitle(null);

  return (
    <div>
      <section className="relative overflow-hidden">
        <div className="relative mx-auto max-w-page px-5 pb-12 pt-16 text-center sm:px-8 sm:pb-16 sm:pt-24">
          <p className="overline">A little magic, made by you</p>
          <h1 className="mx-auto mt-6 max-w-[16ch] font-display text-[clamp(2.9rem,7vw,5.4rem)] font-light leading-[0.99] tracking-[-0.035em] text-ink">
            Give your images
            <br />
            <span className="doodle-underline">a second life.</span>
          </h1>
          <p className="mx-auto mt-6 max-w-md text-sm leading-relaxed text-muted sm:text-base">
            One picture. One video. A little bit of magic.
          </p>

          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Button to={user ? '/create' : '/register'} className="px-6 py-3.5 text-[13px]">
              Create your experience <ArrowRight size={15} />
            </Button>
            <a href="#how" className="btn btn-quiet px-4 py-3 text-[13px]">
              See how it works <span className="text-clay">↓</span>
            </a>
          </div>

          <div className="mt-6 flex items-center justify-center gap-2 text-[10px] uppercase tracking-[0.16em] text-muted">
            <Spark className="h-3.5 w-3.5 text-clay" />
            No app. No headset. Just a camera.
          </div>

          <div className="pointer-events-none absolute left-[3%] top-[32%] hidden w-44 -rotate-[6deg] xl:block">
            <MarginNote className="text-[1.3rem] leading-tight text-left" rotate={-5}>
              for the wall,
              <br />
              the street, the shelf…
            </MarginNote>
            <ArrowDoodle className="mt-1 ml-12 h-8 w-16 rotate-[48deg] text-clay/70" />
          </div>

          <div className="pointer-events-none absolute right-[2%] top-[16%] hidden w-40 xl:block">
            <PhoneScanDoodle className="ml-auto h-48 w-36 -rotate-3 text-[#a69480]" />
            <MarginNote className="mt-[-6px] text-right text-[1.2rem]" rotate={3}>
              point, look, listen ↗
            </MarginNote>
          </div>
        </div>

        <StudioPreview />
      </section>

      <section id="how" className="mt-20 border-y border-line bg-paper/45 sm:mt-28">
        <div className="mx-auto max-w-page px-5 py-16 sm:px-8 sm:py-20">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="section-kicker">How it works</p>
              <h2 className="mt-4 font-display text-[clamp(2rem,4vw,3rem)] leading-[1.05] tracking-[-0.025em]">
                Three small steps.
              </h2>
            </div>
            <MarginNote className="pb-1 text-[1.35rem]" rotate={-2}>
              the rest is a little bit of magic
            </MarginNote>
          </div>

          <div className="relative mt-10 grid border-y border-line md:grid-cols-3">
            {STEPS.map((step, index) => (
              <div
                key={step.number}
                className={`relative px-1 py-7 sm:px-5 md:px-7 md:py-8 ${
                  index < STEPS.length - 1 ? 'border-b border-line md:border-b-0 md:border-r' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-baseline gap-3">
                    <span className="font-mono text-[10px] tracking-[0.12em] text-clay">{step.number}</span>
                    <span className="h-px w-8 bg-line" aria-hidden="true" />
                  </div>
                  <step.Doodle className="h-12 w-14 text-[#ae9c88]" />
                </div>
                <h3 className="mt-6 font-display text-[1.45rem] leading-tight">{step.title}</h3>
                <p className="mt-2 max-w-[30ch] text-xs leading-relaxed text-muted">{step.description}</p>
                {index < STEPS.length - 1 && (
                  <ArrowDoodle className="absolute -right-8 top-1/2 hidden h-7 w-16 text-clay/60 md:block" />
                )}
              </div>
            ))}
          </div>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-center gap-2 text-[11px] text-muted">
              <Camera size={13} className="text-clay" />
              Camera AR needs a phone or tablet with a supported browser. On a TV, show the QR code and scan it with your phone.
            </p>
            <Link to="/create" className="inline-flex items-center gap-1 text-[11px] text-ink underline decoration-line underline-offset-4 hover:decoration-ink">
              Start at step one <ArrowUpRight size={12} />
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-page px-5 py-20 sm:px-8 sm:py-24">
        <div className="relative mx-auto max-w-3xl text-center">
          <Squiggle className="mx-auto h-4 w-16 text-clay/70" />
          <blockquote className="mt-7 font-display text-[clamp(1.7rem,3.6vw,2.7rem)] leading-[1.16] tracking-[-0.02em] text-ink">
            “An image is a door. A video is what’s waiting behind it.”
          </blockquote>
          <p className="mt-6 text-[10px] uppercase tracking-[0.2em] text-muted">Notes from AR STUDIO</p>
          <Spark className="absolute -right-2 top-2 h-5 w-5 text-clay/80 sm:right-10" />
        </div>

        <div className="relative mx-auto mt-16 max-w-[900px] border border-line bg-paper p-6 sm:p-10">
          <div className="grid items-center gap-8 sm:grid-cols-[1fr_auto]">
            <div>
              <p className="section-kicker">A blank wall is an opportunity</p>
              <h2 className="mt-4 max-w-[18ch] font-display text-[clamp(1.9rem,4vw,2.8rem)] leading-[1.08]">
                Your next poster could hum.
              </h2>
              <p className="mt-3 max-w-md text-sm leading-relaxed text-muted">
                AR STUDIO is a small, careful tool for artists, galleries, shops and people who like to leave a little
                surprise for the next person.
              </p>
              <div className="mt-6 flex flex-wrap gap-2">
                <Button to={user ? '/create' : '/register'} className="px-5 py-3 text-xs">
                  {user ? 'Open the studio' : 'Make your first experience'} <ArrowUpRight size={14} />
                </Button>
                <Link to={user ? '/dashboard' : '/login'} className="btn btn-quiet px-4 py-3 text-xs">
                  {user ? 'Open your dashboard' : 'I already have a key'}
                </Link>
              </div>
            </div>
            <div className="relative hidden h-40 w-44 sm:block">
              <div className="absolute inset-0 rotate-3 border border-line bg-[#f4ecdf]">
                <FrameDoodle className="absolute left-4 top-5 h-16 w-20 text-[#b7a48c]" />
                <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between">
                  <span className="font-hand text-lg text-muted">a little film</span>
                  <Play size={14} className="text-clay" />
                </div>
              </div>
              <div className="absolute inset-0 -rotate-2 border border-line bg-paper/95 p-4">
                <QrCode size={36} strokeWidth={1.2} className="text-[#726454]" />
                <p className="mt-2 font-hand text-lg leading-none text-muted">scan me</p>
                <div className="absolute bottom-3 left-4 flex items-center gap-1 text-[9px] uppercase tracking-[0.12em] text-muted">
                  <Sparkles size={10} /> AR STUDIO
                </div>
              </div>
              <ArrowDoodle className="absolute -bottom-10 -left-8 h-8 w-20 -rotate-12 text-clay/60" />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
