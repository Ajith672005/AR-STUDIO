import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowUpRight,
  Camera,
  Check,
  LoaderCircle,
  Lock,
  ScanLine,
  TriangleAlert,
} from 'lucide-react';
import ARScanner from '../ar/ARScanner';
import { requestCameraPermission } from '../ar/imageTracking';
import { useExperience } from '../hooks/useExperience';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { isSecureCameraContext } from '../lib/browser';
import { publicExperienceUrl, ratioLabel } from '../lib/constants';
import { renderQrToCanvas } from '../services/qrService';
import { Spark, Tape } from '../components/Sketches';

function PublicShell({ children }) {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-line">
        <div className="safe-x mx-auto flex h-16 max-w-page items-center justify-between gap-4">
          <Link to="/" className="flex items-baseline gap-1.5" aria-label="AR STUDIO home">
            <span className="text-[16px] font-semibold tracking-[-0.03em]">AR STUDIO</span>
            <span className="h-1.5 w-1.5 rounded-full bg-clay" aria-hidden="true" />
          </Link>
          <p className="text-[9px] uppercase tracking-[0.2em] text-muted">A little magic, made by you.</p>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="safe-bottom border-t border-line">
        <div className="safe-x mx-auto flex max-w-page flex-col gap-2 py-5 text-[10px] text-muted sm:flex-row sm:items-center sm:justify-between">
          <p>Made with curiosity · AR STUDIO</p>
          <Link to="/" className="inline-flex items-center gap-1 text-muted hover:text-ink">
            Make your own <ArrowUpRight size={11} />
          </Link>
        </div>
      </footer>
    </div>
  );
}

function PortableQr({ url }) {
  const ref = useRef(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!ref.current || !url) return;
    renderQrToCanvas(ref.current, url, { width: 640 }).catch(() => setFailed(true));
  }, [url]);

  if (failed) return null;

  return (
    <div className="hidden border border-line bg-paper p-3 lg:block">
      <canvas
        ref={ref}
        width="640"
        height="640"
        className="mx-auto block h-auto w-40 xl:w-52"
        role="img"
        aria-label="QR code for this experience"
      />
      <p className="mt-2 text-center font-hand text-lg text-muted">on a TV? scan me ↗</p>
    </div>
  );
}

export default function ARExperience() {
  const { id } = useParams();
  const { data, loading, error, retry } = useExperience(id);
  const [mode, setMode] = useState('intro');
  const [starting, setStarting] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [startKey, setStartKey] = useState(0);
  const [scanData, setScanData] = useState(null);
  const experience = data?.experience;
  useDocumentTitle(experience?.title || 'AR experience');

  const cameraSupported =
    typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia);
  const secure = isSecureCameraContext();
  const canStart = cameraSupported && secure;

  useEffect(() => {
    setMode('intro');
    setScanData(null);
    setCameraError('');
  }, [id]);

  const start = async () => {
    if (!canStart || starting) return;
    setStarting(true);
    setCameraError('');
    try {
      await requestCameraPermission();
      // Signed asset links are only good for a while. If this page has been
      // open near the end of that window, ask for fresh ones before the camera
      // starts so the target and video always load.
      let usable = data;
      const expiry = Date.parse(usable?.expiresAt ?? '');
      if (Number.isFinite(expiry) && expiry - Date.now() < 120_000) {
        const fresh = await retry();
        if (!fresh?.assets) {
          setCameraError('The experience could not be refreshed. Check your connection and try again.');
          setStarting(false);
          return;
        }
        usable = fresh;
      }
      if (!usable?.assets) {
        setStarting(false);
        return;
      }
      setScanData(usable);
      setStartKey((value) => value + 1);
      setMode('active');
    } catch (err) {
      setCameraError(err?.message || 'The camera could not be started.');
    } finally {
      setStarting(false);
    }
  };

  if (loading) {
    return (
      <PublicShell>
        <div className="flex min-h-[60vh] items-center justify-center px-5">
          <div className="text-center">
            <LoaderCircle size={22} className="mx-auto animate-spin text-clay" />
            <p className="mt-3 font-hand text-2xl text-muted">Opening the little world…</p>
          </div>
        </div>
      </PublicShell>
    );
  }

  if (error || !experience || !data?.assets) {
    return (
      <PublicShell>
        <div className="mx-auto max-w-lg px-5 py-20 text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-line bg-paper">
            <ScanLine size={22} strokeWidth={1.4} className="text-clay" />
          </span>
          <h1 className="mt-5 font-display text-3xl">This little world is out of reach.</h1>
          <p className="mt-3 text-sm leading-relaxed text-muted">
            {error || 'This experience is not published, or its link has changed.'}
          </p>
          <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
            <button type="button" onClick={retry} className="btn btn-primary px-5 py-3 text-xs">
              Try again
            </button>
            <Link to="/" className="btn btn-ghost px-5 py-3 text-xs">
              <ArrowLeft size={14} /> Back to AR STUDIO
            </Link>
          </div>
        </div>
      </PublicShell>
    );
  }

  if (mode === 'active' && scanData) {
    return (
      <ARScanner
        key={`${startKey}-${scanData.expiresAt ?? 'live'}`}
        experience={scanData.experience}
        assets={scanData.assets}
        onExit={() => {
          setScanData(null);
          setMode('intro');
        }}
      />
    );
  }

  return (
    <PublicShell>
      <div className="mx-auto grid max-w-page gap-10 px-5 py-10 sm:px-8 sm:py-16 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16">
        <section className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="tag border-[#e2d793] bg-[#fbf6cf] text-[#7a6d2b]">Live AR experience</span>
            <span className="tag">
              <Camera size={10} /> Camera needed
            </span>
            <span className="tag">{ratioLabel(experience.aspectRatio)}</span>
          </div>

          <h1 className="mt-6 max-w-[15ch] font-display text-[clamp(2.4rem,6vw,4.2rem)] font-light leading-[0.99] tracking-[-0.035em]">
            {experience.title || 'A little world in print.'}
          </h1>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-muted">
            Hold your phone up to the original image. The picture will remember what it was hiding.
          </p>

          <div className="mt-7 grid gap-2 sm:grid-cols-3">
            {[
              'Point your camera at the original image.',
              'Keep the image inside the camera frame.',
              'Move slowly for better tracking.',
            ].map((line, index) => (
              <div key={line} className="border border-line bg-paper/85 p-3">
                <span className="font-mono text-[9px] text-clay">0{index + 1}</span>
                <p className="mt-1.5 text-[11px] leading-relaxed text-muted">{line}</p>
              </div>
            ))}
          </div>

          <div className="mt-7">
            <button
              type="button"
              onClick={start}
              disabled={!canStart || starting}
              className="btn btn-primary w-full max-w-sm py-4 text-sm sm:w-auto sm:px-8"
            >
              {starting ? <LoaderCircle size={16} className="animate-spin" /> : <ScanLine size={16} />}
              {starting ? 'Opening camera…' : 'Start AR'}
            </button>
            <p className="mt-2 flex items-center gap-1.5 text-[10px] text-muted">
              <Lock size={10} /> Camera frames stay on your device. No account needed.
            </p>
          </div>

          {!canStart && (
            <div className="tip-note mt-4 max-w-md border-[#e8dcc0] bg-[#fdf6e4] text-xs">
              <TriangleAlert size={15} className="mt-0.5 shrink-0 text-clay" />
              <span>
                {!secure
                  ? 'Camera access needs an HTTPS connection. Open the published AR STUDIO link.'
                  : 'This browser cannot reach a camera. On a TV or desktop without a camera, scan the QR code with a phone instead.'}
              </span>
            </div>
          )}

          {cameraError && (
            <div className="error-note mt-4 max-w-md text-xs">
              <TriangleAlert size={15} className="mt-0.5 shrink-0" />
              <span>{cameraError}</span>
            </div>
          )}

          <div className="mt-6 flex flex-wrap items-center gap-2 text-[10px] text-muted">
            <Check size={11} className="text-success" /> Works on modern iPhone and Android browsers
            <span className="mx-1 text-line">·</span>
            <span>Published {new Date(experience.publishedAt || experience.createdAt || Date.now()).toLocaleDateString()}</span>
          </div>
        </section>

        <aside className="relative mx-auto w-full max-w-sm lg:mx-0">
          <div className="paper-panel relative p-3">
            <Tape className="-top-3 left-8 rotate-[-2deg]" />
            {data.assets.imageUrl ? (
              <img
                src={data.assets.imageUrl}
                alt="The image this experience recognises"
                className="max-h-[360px] w-full border border-line object-contain"
              />
            ) : (
              <div className="flex h-64 items-center justify-center border border-dashed border-line">
                <ScanLine size={30} className="text-[#b7a48c]" />
              </div>
            )}
            <div className="flex items-center justify-between gap-2 px-1 pt-3">
              <p className="font-hand text-xl text-muted">the image to find</p>
              <Spark className="h-4 w-4 text-clay" />
            </div>
          </div>

          <div className="mt-4 flex items-end justify-between gap-3">
            <p className="max-w-[18ch] text-[10px] leading-relaxed text-muted">
              A video appears over the print when the camera recognises it.
            </p>
            <PortableQr url={publicExperienceUrl(id)} />
          </div>
        </aside>
      </div>
    </PublicShell>
  );
}
