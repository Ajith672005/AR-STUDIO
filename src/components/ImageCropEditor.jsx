import { useEffect, useMemo, useRef, useState } from 'react';
import { Crop, Minus, Move, Plus, RotateCcw, X } from 'lucide-react';
import { RATIOS, ratioToNumber } from '../lib/constants';
import { cropMetrics, exportCroppedImage, clamp } from '../lib/crop';

export default function ImageCropEditor({
  open,
  imageUrl,
  imageWidth,
  imageHeight,
  initialRatio = '1:1',
  onCancel,
  onApply,
}) {
  const [ratio, setRatio] = useState(initialRatio);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState('');
  const [imageReady, setImageReady] = useState(false);
  const boxRef = useRef(null);
  const imgRef = useRef(null);
  const dragRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    setRatio(initialRatio || '1:1');
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setApplying(false);
    setError('');
    setImageReady(false);
  }, [open, initialRatio]);

  useEffect(() => {
    if (!open) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (event) => {
      if (event.key === 'Escape' && !applying) onCancel?.();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener('keydown', onKey);
    };
  }, [open, applying, onCancel]);

  useEffect(() => {
    if (!open || !boxRef.current) return undefined;
    const element = boxRef.current;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setViewport({ width, height });
    });
    observer.observe(element);
    setViewport({ width: element.clientWidth, height: element.clientHeight });
    return () => observer.disconnect();
  }, [open, ratio]);

  useEffect(() => {
    if (!open) return;
    const onPointerMove = (event) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== event.pointerId) return;
      const base = cropMetrics({
        imageWidth,
        imageHeight,
        viewportWidth: viewport.width,
        viewportHeight: viewport.height,
        zoom,
        panX: 0,
        panY: 0,
      });
      setPan({
        x: clamp(drag.panX + (event.clientX - drag.startX), -base.maxPanX, base.maxPanX),
        y: clamp(drag.panY + (event.clientY - drag.startY), -base.maxPanY, base.maxPanY),
      });
    };
    const onPointerUp = () => {
      dragRef.current = null;
    };
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, [open, imageWidth, imageHeight, viewport, zoom]);

  const aspect = ratioToNumber(ratio);
  const metrics = useMemo(
    () =>
      cropMetrics({
        imageWidth,
        imageHeight,
        viewportWidth: viewport.width,
        viewportHeight: viewport.height,
        zoom,
        panX: pan.x,
        panY: pan.y,
      }),
    [imageWidth, imageHeight, viewport, zoom, pan],
  );

  if (!open) return null;

  const changeRatio = (next) => {
    setRatio(next);
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const changeZoom = (next) => {
    setZoom(next);
    setPan({ x: 0, y: 0 });
  };

  const apply = async () => {
    if (!imgRef.current || !viewport.width || !imageReady) return;
    setApplying(true);
    setError('');
    try {
      const result = await exportCroppedImage(imgRef.current, {
        viewportWidth: viewport.width,
        viewportHeight: viewport.height,
        zoom,
        panX: metrics.panX,
        panY: metrics.panY,
        ratio,
        maxEdge: 2048,
      });
      onApply({ ...result, ratio });
    } catch (err) {
      setError(err?.message || 'The crop could not be created. Try another image.');
      setApplying(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-[#28231f]/50 p-3 sm:p-6"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget && !applying) onCancel?.();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="crop-title"
        className="relative max-h-[94vh] w-full max-w-3xl overflow-y-auto border border-line bg-paper shadow-lift"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-paper px-5 py-4">
          <div>
            <p className="overline">The print</p>
            <h2 id="crop-title" className="mt-1 font-display text-2xl leading-none">
              Crop your image
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={applying}
            className="inline-flex h-9 w-9 items-center justify-center rounded-soft border border-line text-muted hover:text-ink disabled:opacity-50"
            aria-label="Close crop editor"
          >
            <X size={17} />
          </button>
        </div>

        <div className="px-5 py-5">
          <div className="grid grid-cols-4 gap-2">
            {RATIOS.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => changeRatio(item.value)}
                aria-pressed={ratio === item.value}
                className={`border px-2 py-2 text-xs transition-colors ${
                  ratio === item.value ? 'border-ink bg-[#fbf4dc] font-semibold' : 'border-line bg-paper text-muted hover:border-[#b7a48c]'
                }`}
                style={{ borderRadius: 4 }}
              >
                {item.short}
                <span className="mt-0.5 block text-[9px] font-normal uppercase tracking-[0.08em] text-muted">{item.label}</span>
              </button>
            ))}
          </div>

          <div className="mt-4 flex items-center justify-between gap-3 text-[10px] uppercase tracking-[0.12em] text-muted">
            <span>Drag to reposition</span>
            <span>
              {imageWidth} × {imageHeight}px original
            </span>
          </div>

          <div className="mt-2 flex justify-center bg-[#efe6d8] p-2 sm:p-3">
            <div
              ref={boxRef}
              className="relative touch-none overflow-hidden bg-[#d9cdbe]"
              style={{
                width: `min(100%, ${Math.min(88, 72 * aspect)}vh, 700px)`,
                aspectRatio: String(aspect),
                cursor: applying ? 'default' : 'grab',
              }}
              onPointerDown={(event) => {
                if (applying || event.button !== 0) return;
                event.currentTarget.setPointerCapture?.(event.pointerId);
                dragRef.current = {
                  pointerId: event.pointerId,
                  startX: event.clientX,
                  startY: event.clientY,
                  panX: metrics.panX,
                  panY: metrics.panY,
                };
              }}
            >
              {imageUrl && (
                <img
                  ref={imgRef}
                  src={imageUrl}
                  alt=""
                  draggable={false}
                  onLoad={() => setImageReady(true)}
                  className="pointer-events-none absolute select-none"
                  style={{
                    width: metrics.drawnWidth || '100%',
                    height: metrics.drawnHeight || '100%',
                    left: metrics.left,
                    top: metrics.top,
                    maxWidth: 'none',
                  }}
                />
              )}
              <div className="pointer-events-none absolute inset-0 border border-white/40" />
              <div className="pointer-events-none absolute inset-x-0 top-1/3 h-px bg-white/30" />
              <div className="pointer-events-none absolute inset-x-0 bottom-1/3 h-px bg-white/30" />
              <div className="pointer-events-none absolute inset-y-0 left-1/3 w-px bg-white/30" />
              <div className="pointer-events-none absolute inset-y-0 right-1/3 w-px bg-white/30" />
              <span className="pointer-events-none absolute left-2 top-2 rounded-sm bg-ink/70 px-2 py-1 font-mono text-[9px] uppercase tracking-[0.1em] text-cream">
                {ratio}
              </span>
            </div>
          </div>

          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="flex flex-1 items-center gap-3">
              <Minus size={14} className="text-muted" />
              <input
                type="range"
                min="1"
                max="4"
                step="0.01"
                value={zoom}
                onChange={(event) => changeZoom(Number(event.target.value))}
                className="h-1.5 w-full cursor-pointer accent-[#DA9654]"
                aria-label="Crop zoom"
              />
              <Plus size={14} className="text-muted" />
              <span className="w-10 text-right font-mono text-[10px] text-muted">{zoom.toFixed(2)}×</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
              className="btn btn-quiet px-3 py-1.5 text-[11px]"
            >
              <RotateCcw size={12} /> Reset
            </button>
          </div>

          <p className="mt-3 flex items-center gap-1.5 text-[10px] text-muted">
            <Move size={12} /> The original file is never modified. Only the crop becomes the AR target.
          </p>

          {error && <div className="error-note mt-4">{error}</div>}
        </div>

        <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-3 border-t border-line bg-paper px-5 py-4">
          <p className="hand text-lg text-clay">nothing is stretched ↗</p>
          <div className="flex items-center gap-2">
            <button type="button" className="btn btn-ghost px-4 py-2.5 text-xs" onClick={onCancel} disabled={applying}>
              Cancel
            </button>
            <button type="button" className="btn btn-primary px-4 py-2.5 text-xs" onClick={apply} disabled={applying || !imageReady}>
              <Crop size={14} />
              {applying ? 'Cropping…' : 'Use this crop'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
