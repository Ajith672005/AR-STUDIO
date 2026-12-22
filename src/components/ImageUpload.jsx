import { useId, useRef, useState } from 'react';
import { Crop, ImagePlus, RefreshCw, Trash2, TriangleAlert } from 'lucide-react';
import { formatBytes, MAX_IMAGE_BYTES, RATIOS, ratioLabel } from '../lib/constants';

export default function ImageUpload({
  image,
  error,
  busy = false,
  onChoose,
  onRemove,
  onCrop,
}) {
  const inputRef = useRef(null);
  const inputId = useId();
  const [dragging, setDragging] = useState(false);

  const pick = (file) => {
    if (!file || busy) return;
    onChoose(file);
  };

  const handleDrop = (event) => {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer?.files?.[0];
    if (file) pick(file);
  };

  const preview = image?.croppedDataUrl || image?.previewUrl;

  return (
    <section className={`relative flex h-full flex-col border border-line bg-paper transition-colors ${dragging ? 'border-clay bg-[#fdf7e9]' : ''}`}>
      <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
        <div>
          <p className="overline">01 — still</p>
          <h2 className="mt-1 font-display text-[1.55rem] leading-none">Your image</h2>
          <p className="mt-1.5 text-xs text-muted">Choose the image people will scan.</p>
        </div>
        <span className="mt-1 h-7 w-7 shrink-0 rounded-full border border-line bg-cream" aria-hidden="true" />
      </div>

      <div
        className="relative flex flex-1 flex-col p-4 sm:p-5"
        onDragEnter={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={(event) => {
          if (event.currentTarget.contains(event.relatedTarget)) return;
          setDragging(false);
        }}
        onDrop={handleDrop}
      >
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) pick(file);
          }}
        />

        {!image ? (
          <label
            htmlFor={inputId}
            className={`flex min-h-[230px] flex-1 cursor-pointer flex-col items-center justify-center rounded-soft border-[1.5px] border-dashed px-5 py-9 text-center transition-colors focus-within:border-clay sm:min-h-[280px] ${
              dragging ? 'border-clay bg-[#fdf7e9]' : 'border-[#cbbba7] bg-cream/50 hover:border-[#b7a48c]'
            }`}
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-full border border-line bg-paper">
              <ImagePlus size={20} strokeWidth={1.4} />
            </span>
            <span className="mt-4 font-display text-xl">Drop image here</span>
            <span className="mt-1 text-xs text-muted">or browse your files</span>
            <span className="btn btn-ghost mt-4 px-4 py-2 text-xs">Browse image</span>
            <span className="mt-4 text-[10px] uppercase tracking-[0.12em] text-muted">
              JPG · PNG · WEBP / max {formatBytes(MAX_IMAGE_BYTES)}
            </span>
          </label>
        ) : (
          <div className="flex flex-1 flex-col">
            <div className="relative flex min-h-[200px] flex-1 items-center justify-center overflow-hidden rounded-soft border border-line bg-[#f7efe3]">
              <img
                src={preview}
                alt={`Preview of ${image.file?.name || 'chosen image'}`}
                className="max-h-[290px] w-full object-contain"
              />
              {image.needsCrop && !image.croppedDataUrl && (
                <span className="absolute left-2 top-2 rounded-full border border-[#e3c0b7] bg-[#fbefec] px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.1em] text-danger">
                  crop needed
                </span>
              )}
              {image.croppedDataUrl && (
                <span className="absolute left-2 top-2 rounded-full border border-[#cddccb] bg-[#eef4ec] px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.1em] text-success">
                  cropped · {image.croppedRatio || ratioLabel(image.approvedRatio)}
                </span>
              )}
              {image.width && (
                <span className="absolute bottom-2 right-2 rounded-sm border border-line bg-paper/95 px-2 py-1 font-mono text-[10px] text-muted">
                  {image.croppedWidth || image.width} × {image.croppedHeight || image.height}
                </span>
              )}
            </div>

            <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
              <div className="col-span-2 min-w-0">
                <dt className="text-[10px] uppercase tracking-[0.12em] text-muted">File</dt>
                <dd className="truncate text-ink" title={image.file?.name}>
                  {image.file?.name}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] uppercase tracking-[0.12em] text-muted">Size</dt>
                <dd>{formatBytes(image.file?.size)}</dd>
              </div>
              <div>
                <dt className="text-[10px] uppercase tracking-[0.12em] text-muted">Proportion</dt>
                <dd>{image.croppedRatio || ratioLabel(image.approvedRatio) || 'Needs a crop'}</dd>
              </div>
              <div>
                <dt className="text-[10px] uppercase tracking-[0.12em] text-muted">Detected</dt>
                <dd>
                  {image.width} × {image.height}px
                </dd>
              </div>
              <div>
                <dt className="text-[10px] uppercase tracking-[0.12em] text-muted">Ratio</dt>
                <dd>{image.width && image.height ? (image.width / image.height).toFixed(2) : '—'}</dd>
              </div>
            </dl>

            {error && (
              <div className="error-note mt-3">
                <TriangleAlert size={14} className="mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {image.needsCrop && !image.croppedDataUrl && (
              <div className="tip-note mt-3 border-[#e8dcc0] bg-[#fdf6e4]">
                <Crop size={14} className="mt-0.5 shrink-0 text-clay" />
                <span>
                  This proportion isn’t one of the four AR frames. Crop it to 1:1, 4:3, 9:16 or 16:9 before compiling.
                </span>
              </div>
            )}

            <div className="mt-auto flex flex-wrap items-center gap-2 pt-4">
              <button type="button" className="btn btn-ghost px-3 py-2 text-xs" onClick={() => inputRef.current?.click()} disabled={busy}>
                <RefreshCw size={13} /> Replace
              </button>
              <button type="button" className="btn btn-ghost px-3 py-2 text-xs" onClick={onCrop} disabled={busy}>
                <Crop size={13} /> {image.croppedDataUrl ? 'Re-crop' : 'Crop image'}
              </button>
              <button type="button" className="btn btn-quiet ml-auto px-2 py-2 text-xs" onClick={onRemove} disabled={busy}>
                <Trash2 size={13} /> Remove
              </button>
            </div>
          </div>
        )}

        {!image && error && (
          <div className="error-note mt-3">
            <TriangleAlert size={14} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>

      <div className="border-t border-line px-5 py-3">
        <p className="text-[10px] leading-relaxed text-muted">
          {image?.croppedDataUrl
            ? 'The cropped image is your printed target. Keep the original on your wall — it stays untouched.'
            : `Four frames only: ${RATIOS.map((ratio) => ratio.value).join(' · ')}.`}
        </p>
      </div>
    </section>
  );
}
