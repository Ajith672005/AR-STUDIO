import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CircleHelp,
  LoaderCircle,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { startImageTrackingSession } from './imageTracking';
import { ratioLabel, ratioToNumber } from '../lib/constants';
import { Spark } from '../components/Sketches';

export default function ARScanner({ experience, assets, onExit }) {
  const containerRef = useRef(null);
  const sessionRef = useRef(null);
  const [phase, setPhase] = useState('loading');
  const [error, setError] = useState('');
  const [errorKind, setErrorKind] = useState('start');
  const [soundOn, setSoundOn] = useState(false);
  const [paused, setPaused] = useState(false);
  const [needsTap, setNeedsTap] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  // The camera stage takes the shape of the uploaded image (which is also the
  // frame the video is fitted to), so the preview is centred and never cropped
  // to a different screen shape.
  const stageAspect = useMemo(() => {
    const width = Number(experience?.cropSettings?.image?.width);
    const height = Number(experience?.cropSettings?.image?.height);
    if (width > 0 && height > 0) return width / height;
    const fromRatio = ratioToNumber(experience?.aspectRatio);
    return fromRatio > 0 ? fromRatio : 1;
  }, [
    experience?.cropSettings?.image?.width,
    experience?.cropSettings?.image?.height,
    experience?.aspectRatio,
  ]);

  useEffect(() => {
    let cancelled = false;
    const container = containerRef.current;
    if (!container) return undefined;
    let session = null;

    (async () => {
      try {
        session = await startImageTrackingSession({
          container,
          targetUrl: assets.targetUrl,
          videoUrl: assets.videoUrl,
          aspectRatio: experience.aspectRatio,
          cropSettings: experience.cropSettings,
          onTargetFound: () => {
            if (cancelled) return;
            setPhase('found');
            setNeedsTap(false);
          },
          onTargetLost: () => {
            if (cancelled) return;
            setPhase('scanning');
          },
          onVideoReady: () => {
            if (cancelled) return;
            setVideoReady(true);
            setNeedsTap(false);
          },
          onVideoBlocked: (message) => {
            if (cancelled) return;
            setNeedsTap(true);
            if (typeof message === 'string' && message) setError(message);
          },
          onVideoError: (message) => {
            if (cancelled) return;
            setErrorKind('media');
            setError(message);
            setPhase('error');
          },
        });

        if (cancelled) {
          session.dispose();
          return;
        }
        sessionRef.current = session;
        await session.start();
        // Keep an early `found` transition if the target appears during startup.
        if (!cancelled) setPhase((current) => (current === 'loading' ? 'scanning' : current));
      } catch (err) {
        try {
          session?.dispose();
        } catch {
          // Ignore.
        }
        if (cancelled) return;
        setError(
          err?.message ||
            'The AR experience could not start. Check camera access and reload the page.',
        );
        setPhase('error');
      }
    })();

    return () => {
      cancelled = true;
      try {
        sessionRef.current?.dispose();
      } catch {
        // Ignore.
      }
      sessionRef.current = null;
    };
  }, [assets.targetUrl, assets.videoUrl, experience.aspectRatio, experience.cropSettings]);

  const toggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    sessionRef.current?.setSound(next);
  };

  const togglePause = () => {
    const next = !paused;
    setPaused(next);
    if (next) sessionRef.current?.pause();
    else sessionRef.current?.play();
  };

  const replay = () => {
    setPaused(false);
    setNeedsTap(false);
    sessionRef.current?.replay();
  };

  const tapToPlay = () => {
    setNeedsTap(false);
    setPaused(false);
    sessionRef.current?.play();
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-[#171411]">
      <div className="absolute inset-0 flex items-center justify-center">
        <div
          ref={containerRef}
          className="ar-stage relative overflow-hidden bg-black"
          style={{ '--ar-aspect': String(stageAspect) }}
          aria-hidden="true"
        />
      </div>
      <div className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/55 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-black/65 to-transparent" />

      <header className="safe-x absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <button
          type="button"
          onClick={onExit}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-soft border border-white/25 bg-[#fffcf6]/95 px-3 py-2 text-[11px] font-medium text-ink"
        >
          <ArrowLeft size={14} /> Leave AR
        </button>
        <div className="min-w-0 text-right">
          <p className="truncate text-[10px] uppercase tracking-[0.16em] text-white/65">
            {ratioLabel(experience.aspectRatio)} · AR STUDIO
          </p>
          <p className="max-w-[50vw] truncate font-display text-sm text-white">{experience.title}</p>
        </div>
        <button
          type="button"
          onClick={() => setHelpOpen(true)}
          className="inline-flex h-[42px] w-[42px] items-center justify-center rounded-soft border border-white/25 bg-[#fffcf6]/95 text-ink"
          aria-label="Scanning help"
        >
          <CircleHelp size={17} />
        </button>
      </header>

      {phase === 'loading' && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#171411]/70 px-6">
          <div className="max-w-xs border border-line bg-paper px-6 py-7 text-center shadow-lift">
            <LoaderCircle size={22} className="mx-auto animate-spin text-clay" />
            <p className="mt-4 font-display text-xl">Opening the little world…</p>
            <p className="mt-2 text-xs leading-relaxed text-muted">
              Loading the tracking target and warming up the camera.
            </p>
          </div>
        </div>
      )}

      {phase === 'error' && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#171411]/80 px-5">
          <div className="w-full max-w-sm border border-line bg-paper p-6 shadow-lift">
            <p className="overline text-danger">{errorKind === 'media' ? 'Video' : 'Camera or target'}</p>
            <h2 className="mt-2 font-display text-2xl">
              {errorKind === 'media' ? 'The video could not play.' : 'We couldn’t start the AR view.'}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              {error || 'Check camera access and try again.'}
            </p>
            <div className="mt-4 tip-note text-[11px]">
              On iPhone use Safari. On Android use Chrome. Camera access needs HTTPS and a working rear camera.
            </div>
            <div className="mt-5 flex flex-col gap-2">
              <button type="button" onClick={() => window.location.reload()} className="btn btn-primary w-full py-2.5 text-xs">
                Reload experience
              </button>
              <button type="button" onClick={onExit} className="btn btn-ghost w-full py-2.5 text-xs">
                Back to the print
              </button>
            </div>
          </div>
        </div>
      )}

      {phase !== 'error' && (
        <>
          <div className="pointer-events-none absolute inset-x-0 top-24 z-10 flex justify-center px-5">
            <div
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[10px] uppercase tracking-[0.12em] ${
                phase === 'found'
                  ? 'border-[#cddccb] bg-[#eef4ec]/95 text-success'
                  : 'border-white/25 bg-black/45 text-white'
              }`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${phase === 'found' ? 'bg-success' : 'animate-pulse-line bg-white'}`} />
              {phase === 'found' ? 'Image found — video playing' : 'Looking for your image'}
            </div>
          </div>

          {phase === 'scanning' && (
            <div className="pointer-events-none absolute inset-x-0 bottom-32 z-10 flex justify-center px-5">
              <div className="max-w-sm border border-white/20 bg-[#fffcf6]/95 px-4 py-3 text-center">
                <p className="font-display text-base leading-tight">Point your camera at the original image.</p>
                <p className="mt-1 text-[10px] text-muted">
                  Keep the image inside the frame and move slowly.
                </p>
              </div>
            </div>
          )}

          <div className="safe-x safe-bottom absolute inset-x-0 bottom-0 z-20 flex items-center justify-center">
            <div className="flex w-full max-w-md items-center justify-between gap-1 rounded-soft border border-white/25 bg-[#fffcf6]/95 p-1.5">
              <button
                type="button"
                onClick={toggleSound}
                className="flex min-h-[50px] flex-1 flex-col items-center justify-center gap-1 rounded-[4px] px-2 text-ink hover:bg-[#f4ecdf]"
                aria-pressed={soundOn}
              >
                {soundOn ? <Volume2 size={18} /> : <VolumeX size={18} />}
                <span className="text-[9px] uppercase tracking-[0.1em] text-muted">{soundOn ? 'Sound on' : 'Sound off'}</span>
              </button>
              <button
                type="button"
                onClick={togglePause}
                className="flex min-h-[50px] flex-1 flex-col items-center justify-center gap-1 rounded-[4px] px-2 text-ink hover:bg-[#f4ecdf]"
                aria-pressed={paused}
              >
                {paused ? <Play size={18} /> : <Pause size={18} />}
                <span className="text-[9px] uppercase tracking-[0.1em] text-muted">{paused ? 'Play' : 'Pause'}</span>
              </button>
              <button
                type="button"
                onClick={replay}
                className="flex min-h-[50px] flex-1 flex-col items-center justify-center gap-1 rounded-[4px] px-2 text-ink hover:bg-[#f4ecdf]"
              >
                <RotateCcw size={17} />
                <span className="text-[9px] uppercase tracking-[0.1em] text-muted">Replay</span>
              </button>
              <button
                type="button"
                onClick={onExit}
                className="flex min-h-[50px] flex-1 flex-col items-center justify-center gap-1 rounded-[4px] px-2 text-ink hover:bg-[#f4ecdf]"
              >
                <X size={18} />
                <span className="text-[9px] uppercase tracking-[0.1em] text-muted">Exit</span>
              </button>
            </div>
          </div>

          {phase === 'found' && (
            <p className="pointer-events-none absolute bottom-24 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap text-[9px] uppercase tracking-[0.14em] text-white/70">
              {!videoReady ? 'loading video…' : paused ? 'video paused' : 'video ready'}
            </p>
          )}

          {needsTap && phase === 'found' && (
            <div className="absolute inset-0 z-20 flex items-center justify-center px-5">
              <button
                type="button"
                onClick={tapToPlay}
                className="inline-flex items-center gap-2 border border-line bg-sun px-5 py-3 text-sm font-medium text-ink shadow-lift"
              >
                <Play size={17} /> Tap to play the video
              </button>
            </div>
          )}
        </>
      )}

      {helpOpen && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#171411]/70 px-5" onPointerDown={(event) => {
          if (event.target === event.currentTarget) setHelpOpen(false);
        }}>
          <div className="w-full max-w-sm border border-line bg-paper p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="overline">Scanning notes</p>
                <h2 className="mt-1 font-display text-2xl">A steady hand.</h2>
              </div>
              <button type="button" onClick={() => setHelpOpen(false)} aria-label="Close help" className="text-muted hover:text-ink">
                <X size={17} />
              </button>
            </div>
            <ul className="mt-4 space-y-3 text-sm text-muted">
              <li className="flex gap-2"><Spark className="mt-1 h-3 w-3 shrink-0 text-clay" /> Point your camera at the original image.</li>
              <li className="flex gap-2"><Spark className="mt-1 h-3 w-3 shrink-0 text-clay" /> Keep the image inside the camera frame.</li>
              <li className="flex gap-2"><Spark className="mt-1 h-3 w-3 shrink-0 text-clay" /> Move slowly for better tracking.</li>
              <li className="flex gap-2"><Spark className="mt-1 h-3 w-3 shrink-0 text-clay" /> Good light and a flat surface help the most.</li>
            </ul>
            <button type="button" onClick={() => setHelpOpen(false)} className="btn btn-primary mt-5 w-full py-2.5 text-xs">
              Got it
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
