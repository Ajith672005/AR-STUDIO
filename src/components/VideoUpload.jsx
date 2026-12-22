import { useId, useRef, useState } from 'react';
import { RefreshCw, Trash2, TriangleAlert, Video } from 'lucide-react';
import { formatBytes, formatDuration, MAX_VIDEO_BYTES, ratioLabel } from '../lib/constants';

export default function VideoUpload({ video, error, busy = false, onChoose, onRemove }) {
  const inputRef = useRef(null);
  const inputId = useId();
  const [dragging, setDragging] = useState(false);

  const pick = (file) => {
    if (!file || busy) return;
    onChoose(file);
  };

  return (
    <section className={`relative flex h-full flex-col border border-line bg-paper transition-colors ${dragging ? 'border-clay bg-[#fdf7e9]' : ''}`}>
      <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
        <div>
          <p className="overline">02 — motion</p>
          <h2 className="mt-1 font-display text-[1.55rem] leading-none">Your video</h2>
          <p className="mt-1.5 text-xs text-muted">Choose the video that comes to life.</p>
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
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          const file = event.dataTransfer?.files?.[0];
          if (file) pick(file);
        }}
      >
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          accept="video/mp4,video/webm"
          className="sr-only"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) pick(file);
          }}
        />

        {!video ? (
          <label
            htmlFor={inputId}
            className={`flex min-h-[230px] flex-1 cursor-pointer flex-col items-center justify-center rounded-soft border-[1.5px] border-dashed px-5 py-9 text-center transition-colors focus-within:border-clay sm:min-h-[280px] ${
              dragging ? 'border-clay bg-[#fdf7e9]' : 'border-[#cbbba7] bg-cream/50 hover:border-[#b7a48c]'
            }`}
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-full border border-line bg-paper">
              <Video size={20} strokeWidth={1.4} />
            </span>
            <span className="mt-4 font-display text-xl">Drop video here</span>
            <span className="mt-1 text-xs text-muted">or browse your files</span>
            <span className="btn btn-ghost mt-4 px-4 py-2 text-xs">Browse video</span>
            <span className="mt-4 text-[10px] uppercase tracking-[0.12em] text-muted">
              MP4 · WEBM / max {formatBytes(MAX_VIDEO_BYTES)}
            </span>
          </label>
        ) : (
          <div className="flex flex-1 flex-col">
            <div className="relative flex min-h-[200px] flex-1 items-center justify-center overflow-hidden rounded-soft border border-line bg-[#2b2722]">
              <video
                src={video.previewUrl}
                controls
                muted
                loop
                playsInline
                preload="metadata"
                className="max-h-[290px] w-full object-contain"
              />
              <span className="pointer-events-none absolute right-2 top-2 rounded-sm border border-white/20 bg-black/55 px-2 py-1 font-mono text-[10px] text-white">
                {video.width} × {video.height}
              </span>
            </div>

            <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
              <div className="col-span-2 min-w-0">
                <dt className="text-[10px] uppercase tracking-[0.12em] text-muted">File</dt>
                <dd className="truncate" title={video.file?.name}>
                  {video.file?.name}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] uppercase tracking-[0.12em] text-muted">Size</dt>
                <dd>{formatBytes(video.file?.size)}</dd>
              </div>
              <div>
                <dt className="text-[10px] uppercase tracking-[0.12em] text-muted">Length</dt>
                <dd>{formatDuration(video.duration) || '—'}</dd>
              </div>
              <div>
                <dt className="text-[10px] uppercase tracking-[0.12em] text-muted">Proportion</dt>
                <dd>{ratioLabel(video.approvedRatio) || '—'}</dd>
              </div>
              <div>
                <dt className="text-[10px] uppercase tracking-[0.12em] text-muted">Ratio</dt>
                <dd>{(video.width / video.height).toFixed(2)}</dd>
              </div>
            </dl>

            {error && (
              <div className="error-note mt-3">
                <TriangleAlert size={14} className="mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="mt-auto flex flex-wrap items-center gap-2 pt-4">
              <button type="button" className="btn btn-ghost px-3 py-2 text-xs" onClick={() => inputRef.current?.click()} disabled={busy}>
                <RefreshCw size={13} /> Replace
              </button>
              <button type="button" className="btn btn-quiet ml-auto px-2 py-2 text-xs" onClick={onRemove} disabled={busy}>
                <Trash2 size={13} /> Remove
              </button>
            </div>
          </div>
        )}

        {!video && error && (
          <div className="error-note mt-3">
            <TriangleAlert size={14} className="mt-0.5 shrink-0" />
            <span>{error}</span>
          </div>
        )}
      </div>

      <div className="border-t border-line px-5 py-3">
        <p className="text-[10px] leading-relaxed text-muted">
          H.264 MP4 plays most reliably. Sound starts muted so the magic works on mobile.
        </p>
      </div>
    </section>
  );
}
