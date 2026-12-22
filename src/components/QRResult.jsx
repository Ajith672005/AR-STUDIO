import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Check, Copy, Download, ExternalLink, Plus, QrCode } from 'lucide-react';
import { renderQrToCanvas, downloadQrPng } from '../services/qrService';
import { Tape } from './Sketches';

export default function QRResult({ experience, publicUrl, imageUrl }) {
  const canvasRef = useRef(null);
  const [copied, setCopied] = useState(false);
  const [qrError, setQrError] = useState('');
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!canvasRef.current || !publicUrl) return undefined;
    renderQrToCanvas(canvasRef.current, publicUrl, { width: 1024 })
      .then(() => {
        if (!cancelled) setQrError('');
      })
      .catch(() => {
        if (!cancelled) setQrError('The QR code could not be drawn. Copy the link instead.');
      });
    return () => {
      cancelled = true;
    };
  }, [publicUrl]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      const input = document.getElementById('public-experience-url');
      if (input) {
        input.select();
        input.setSelectionRange(0, publicUrl.length);
        document.execCommand?.('copy');
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2200);
      }
    }
  };

  const download = async () => {
    setDownloading(true);
    try {
      await downloadQrPng(publicUrl, `ar-studio-${experience.id.slice(0, 8)}-qr.png`);
    } catch {
      setQrError('The QR download did not start. Try again.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="paper-panel relative mx-auto max-w-3xl p-5 sm:p-8">
      <Tape className="-top-3 left-10 rotate-[-2deg]" />
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-5">
        <div>
          <p className="overline">Ready to share</p>
          <h1 className="mt-2 font-display text-[clamp(1.9rem,4vw,2.7rem)] leading-[1.05]">
            {experience.title || 'Untitled experience'}
          </h1>
          <p className="mt-2 max-w-md text-sm text-muted">
            This link and this QR code point to exactly the same little world.
          </p>
        </div>
        <span className="tag border-[#cddccb] bg-[#eef4ec] text-success">
          <Check size={11} /> Published
        </span>
      </div>

      <div className="mt-6 grid gap-6 sm:grid-cols-[1fr_260px]">
        <div className="min-w-0">
          {imageUrl ? (
            <div className="overflow-hidden border border-line bg-[#f4ecdf]">
              <img src={imageUrl} alt="The published AR target" className="max-h-[320px] w-full object-contain" />
            </div>
          ) : (
            <div className="flex min-h-[220px] items-center justify-center border border-dashed border-line bg-cream/60 text-xs text-muted">
              Image preview will appear here.
            </div>
          )}

          <div className="mt-4">
            <label htmlFor="public-experience-url" className="field-label">
              Shareable URL
            </label>
            <div className="flex gap-2">
              <input
                id="public-experience-url"
                readOnly
                value={publicUrl}
                onFocus={(event) => event.target.select()}
                className="input min-w-0 font-mono text-[11px]"
              />
              <button type="button" onClick={copy} className="btn btn-ghost shrink-0 px-3 py-2 text-xs">
                {copied ? <Check size={14} /> : <Copy size={14} />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2">
            <a href={publicUrl} target="_blank" rel="noreferrer" className="btn btn-ink px-4 py-2.5 text-xs">
              Open experience <ArrowUpRight size={14} />
            </a>
            <button type="button" onClick={download} disabled={downloading} className="btn btn-ghost px-4 py-2.5 text-xs">
              <Download size={14} /> {downloading ? 'Preparing…' : 'Download QR'}
            </button>
            <Link to="/create" className="btn btn-quiet px-3 py-2.5 text-xs">
              <Plus size={14} /> Create another
            </Link>
          </div>

          <p className="mt-4 text-[10px] leading-relaxed text-muted">
            Anyone with this link can view the experience — no account needed. Camera-based AR works on phones and tablets
            with a compatible browser. On a TV, show the QR code and scan it with a phone.
          </p>
        </div>

        <div className="flex flex-col items-center">
          <div className="relative border border-line bg-paper p-4 shadow-paper">
            <Tape className="-top-3 left-1/2 -translate-x-1/2 rotate-1" />
            <canvas
              ref={canvasRef}
              className="block aspect-square h-auto w-full max-w-[220px]"
              width="1024"
              height="1024"
              aria-label={`QR code linking to ${publicUrl}`}
              role="img"
            />
            <p className="mt-3 text-center font-hand text-xl text-muted">scan me ↗</p>
          </div>
          <p className="mt-3 flex items-center gap-1.5 text-center text-[10px] uppercase tracking-[0.12em] text-muted">
            <QrCode size={12} /> Exactly this URL
          </p>
          {qrError && <p className="error-note mt-3 text-[11px]">{qrError}</p>}
          <a
            href={publicUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-4 inline-flex items-center gap-1 text-[11px] text-muted underline decoration-line underline-offset-4 hover:text-ink"
          >
            Test the public page <ExternalLink size={11} />
          </a>
        </div>
      </div>
    </div>
  );
}
