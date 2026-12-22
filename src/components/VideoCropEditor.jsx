import { useEffect, useState } from 'react';
import { Check, Crop, Expand, Move, SlidersHorizontal, X } from 'lucide-react';
import { ratioLabel, ratioToNumber } from '../lib/constants';

function Preview({ videoUrl, targetAspect, fit, offsetX, offsetY }) {
  return (
    <div className="flex h-[210px] w-full items-center justify-center bg-[#e7dccd] p-2 sm:h-[240px]">
      <div
        className="relative overflow-hidden bg-[#2b2722]"
        style={{ height: '100%', aspectRatio: String(targetAspect), maxWidth: '100%' }}
      >
        <video
          src={videoUrl}
          muted
          loop
          autoPlay
          playsInline
          className={`absolute inset-0 h-full w-full ${fit === 'cover' ? 'object-cover' : 'object-contain'}`}
          style={
            fit === 'cover'
              ? { objectPosition: `${50 + offsetX * 50}% ${50 + offsetY * 50}%` }
              : undefined
          }
        />
        {fit === 'contain' && (
          <span className="pointer-events-none absolute inset-0 border border-dashed border-white/35" />
        )}
      </div>
    </div>
  );
}

export default function VideoCropEditor({
  open,
  videoUrl,
  targetRatio,
  videoWidth,
  videoHeight,
  imageRatioLabel,
  initialFit = 'cover',
  initialOffsetX = 0,
  initialOffsetY = 0,
  onCancel,
  onApply,
}) {
  const [fit, setFit] = useState(initialFit);
  const [offsetX, setOffsetX] = useState(initialOffsetX);
  const [offsetY, setOffsetY] = useState(initialOffsetY);

  useEffect(() => {
    if (!open) return;
    setFit(initialFit || 'cover');
    setOffsetX(Number(initialOffsetX) || 0);
    setOffsetY(Number(initialOffsetY) || 0);
  }, [open, initialFit, initialOffsetX, initialOffsetY]);

  useEffect(() => {
    if (!open) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (event) => {
      if (event.key === 'Escape') onCancel?.();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener('keydown', onKey);
    };
  }, [open, onCancel]);

  if (!open) return null;

  const targetAspect = ratioToNumber(targetRatio);
  const videoAspect = videoWidth && videoHeight ? videoWidth / videoHeight : targetAspect;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-[#28231f]/50 p-3 sm:p-6"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) onCancel?.();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="video-fit-title"
        className="relative max-h-[94vh] w-full max-w-3xl overflow-y-auto border border-line bg-paper shadow-lift"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-paper px-5 py-4">
          <div>
            <p className="overline">The projection</p>
            <h2 id="video-fit-title" className="mt-1 font-display text-2xl leading-none">
              Frame your video
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex h-9 w-9 items-center justify-center rounded-soft border border-line text-muted hover:text-ink"
            aria-label="Close video framing editor"
          >
            <X size={17} />
          </button>
        </div>

        <div className="px-5 py-5">
          <div className="tip-note border-[#e8dcc0] bg-[#fdf6e4]">
            <SlidersHorizontal size={15} className="mt-0.5 shrink-0 text-clay" />
            <span>
              Your image and video have different proportions. Your image is {ratioLabel(targetRatio)} and the video is{' '}
              {ratioLabel(imageRatioLabel) || `${videoAspect.toFixed(2)}:1`}. Choose how the motion should sit inside the{' '}
              {targetRatio} AR frame.
            </span>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setFit('cover')}
              aria-pressed={fit === 'cover'}
              className={`overflow-hidden border text-left transition-colors ${
                fit === 'cover' ? 'border-ink ring-1 ring-ink' : 'border-line hover:border-[#b7a48c]'
              }`}
              style={{ borderRadius: 4 }}
            >
              <div className="flex items-center justify-between gap-2 border-b border-line bg-paper px-3 py-2">
                <span className="flex items-center gap-1.5 text-xs font-semibold">
                  <Crop size={13} /> Crop to fill
                  <span className="rounded-full bg-sun px-1.5 py-0.5 text-[8px] uppercase tracking-[0.1em]">default</span>
                </span>
                {fit === 'cover' && <Check size={14} />}
              </div>
              <Preview videoUrl={videoUrl} targetAspect={targetAspect} fit="cover" offsetX={offsetX} offsetY={offsetY} />
              <p className="border-t border-line px-3 py-2 text-[10px] leading-relaxed text-muted">
                Covers every pixel of the image. Excess video is cropped, never squeezed.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setFit('contain')}
              aria-pressed={fit === 'contain'}
              className={`overflow-hidden border text-left transition-colors ${
                fit === 'contain' ? 'border-ink ring-1 ring-ink' : 'border-line hover:border-[#b7a48c]'
              }`}
              style={{ borderRadius: 4 }}
            >
              <div className="flex items-center justify-between gap-2 border-b border-line bg-paper px-3 py-2">
                <span className="flex items-center gap-1.5 text-xs font-semibold">
                  <Expand size={13} /> Fit entire video
                </span>
                {fit === 'contain' && <Check size={14} />}
              </div>
              <Preview videoUrl={videoUrl} targetAspect={targetAspect} fit="contain" offsetX={0} offsetY={0} />
              <p className="border-t border-line px-3 py-2 text-[10px] leading-relaxed text-muted">
                Keeps the whole frame. The printed image shows through the quiet space around it.
              </p>
            </button>
          </div>

          <div className={`mt-5 border border-line p-4 ${fit === 'contain' ? 'opacity-45' : ''}`}>
            <div className="flex items-center justify-between">
              <p className="flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[0.12em] text-muted">
                <Move size={12} /> Reposition the crop
              </p>
              <button
                type="button"
                className="text-[10px] text-muted underline decoration-line underline-offset-4 hover:text-ink"
                onClick={() => {
                  setOffsetX(0);
                  setOffsetY(0);
                }}
                disabled={fit === 'contain'}
              >
                Centre
              </button>
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1 flex justify-between text-[10px] text-muted">
                  <span>Horizontal</span>
                  <span className="font-mono">{Math.round(offsetX * 100)}</span>
                </span>
                <input
                  type="range"
                  min="-1"
                  max="1"
                  step="0.01"
                  value={offsetX}
                  disabled={fit === 'contain'}
                  onChange={(event) => setOffsetX(Number(event.target.value))}
                  className="h-1.5 w-full accent-[#DA9654]"
                />
              </label>
              <label className="block">
                <span className="mb-1 flex justify-between text-[10px] text-muted">
                  <span>Vertical</span>
                  <span className="font-mono">{Math.round(offsetY * 100)}</span>
                </span>
                <input
                  type="range"
                  min="-1"
                  max="1"
                  step="0.01"
                  value={offsetY}
                  disabled={fit === 'contain'}
                  onChange={(event) => setOffsetY(Number(event.target.value))}
                  className="h-1.5 w-full accent-[#DA9654]"
                />
              </label>
            </div>
          </div>

          <p className="mt-3 text-[10px] leading-relaxed text-muted">
            This setting is stored with the experience and reproduced exactly on the public AR page. The AR frame stays{' '}
            {targetRatio}; the video is never distorted.
          </p>
        </div>

        <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-3 border-t border-line bg-paper px-5 py-4">
          <p className="hand text-lg text-clay">keep it honest ↗</p>
          <div className="flex items-center gap-2">
            <button type="button" className="btn btn-ghost px-4 py-2.5 text-xs" onClick={onCancel}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-primary px-4 py-2.5 text-xs"
              onClick={() =>
                onApply({
                  fit,
                  offsetX: fit === 'cover' ? offsetX : 0,
                  offsetY: fit === 'cover' ? offsetY : 0,
                  videoWidth,
                  videoHeight,
                })
              }
            >
              <Check size={14} /> Use this framing
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
