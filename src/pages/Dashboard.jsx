import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  Copy,
  Download,
  ExternalLink,
  LoaderCircle,
  Plus,
  QrCode,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { ErrorPanel } from '../components/SetupNotice';
import { FrameDoodle, MarginNote, Spark } from '../components/Sketches';
import {
  STATUS_LABELS,
  STORAGE_BUCKETS,
  formatDate,
  publicExperienceUrl,
  ratioLabel,
} from '../lib/constants';
import { deleteExperience, listMyExperiences } from '../services/experienceService';
import { getSignedUrls } from '../services/storageService';
import { downloadQrPng } from '../services/qrService';

const STATUS_STYLES = {
  published: 'border-[#cddccb] bg-[#eef4ec] text-success',
  processing: 'border-[#e8dcc0] bg-[#fdf6e4] text-[#8a6a2f]',
  draft: 'border-line bg-cream text-muted',
  failed: 'border-[#e3c0b7] bg-[#fbefec] text-danger',
  archived: 'border-line bg-cream text-muted',
};

function DeleteDialog({ experience, busy, error, onCancel, onConfirm }) {
  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-[#28231f]/50 p-4"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget && !busy) onCancel();
      }}
    >
      <div role="dialog" aria-modal="true" aria-labelledby="delete-title" className="w-full max-w-md border border-line bg-paper p-6 shadow-lift">
        <p className="overline">Take it down</p>
        <h2 id="delete-title" className="mt-2 font-display text-2xl">
          Delete “{experience.title || 'Untitled experience'}”?
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          This removes the image, video, compiled target and the public link. The QR code will stop working. It cannot be
          undone.
        </p>
        {error && <div className="error-note mt-4">{error}</div>}
        <div className="mt-6 flex items-center justify-end gap-2">
          <button type="button" className="btn btn-ghost px-4 py-2.5 text-xs" onClick={onCancel} disabled={busy}>
            Keep it
          </button>
          <button type="button" className="btn btn-danger px-4 py-2.5 text-xs" onClick={onConfirm} disabled={busy}>
            {busy ? <LoaderCircle size={14} className="animate-spin" /> : <Trash2 size={14} />}
            {busy ? 'Deleting…' : 'Delete experience'}
          </button>
        </div>
      </div>
    </div>
  );
}

function ExperienceRow({ experience, thumbnail, copiedId, onCopy, onDownloadQr, onDelete, qrBusy }) {
  const published = experience.status === 'published';
  const url = publicExperienceUrl(experience.id);

  return (
    <article className="grid gap-4 border-b border-line px-4 py-5 last:border-b-0 sm:grid-cols-[112px_minmax(0,1fr)] sm:items-center sm:px-5 lg:grid-cols-[112px_minmax(0,1fr)_auto]">
      <div className="relative aspect-[4/3] w-full overflow-hidden border border-line bg-[#f3ebde] sm:w-28">
        {thumbnail ? (
          <img src={thumbnail} alt="" className="h-full w-full object-cover" loading="lazy" />
        ) : (
          <div className="flex h-full w-full items-center justify-center">
            <FrameDoodle className="h-10 w-12 text-[#c2b19c]" />
          </div>
        )}
        <span className="absolute bottom-1 right-1 rounded-sm border border-line bg-paper/95 px-1.5 py-0.5 font-mono text-[8px] text-muted">
          {experience.aspect_ratio}
        </span>
      </div>

      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h2
            className="truncate font-display text-xl leading-tight"
            title={experience.title || 'Untitled experience'}
          >
            {experience.title || 'Untitled experience'}
          </h2>
          <span className={`tag ${STATUS_STYLES[experience.status] || STATUS_STYLES.draft}`}>
            {STATUS_LABELS[experience.status] || experience.status}
          </span>
        </div>
        <p className="mt-1.5 text-[11px] text-muted">
          {formatDate(experience.created_at)}
          <span className="mx-1.5 text-line">·</span>
          {ratioLabel(experience.aspect_ratio)}
          <span className="mx-1.5 text-line">·</span>
          {experience.video_fit === 'contain' ? 'Fit entire video' : 'Crop to fill'}
        </p>
        {published ? (
          <div className="mt-2 flex items-center gap-2">
            <code className="max-w-full truncate rounded-sm border border-line bg-cream/70 px-2 py-1 font-mono text-[10px] text-muted">
              {url}
            </code>
          </div>
        ) : (
          <p className="mt-2 text-[10px] text-muted">
            {experience.status === 'failed'
              ? 'Compilation failed. Delete it and try a sharper image.'
              : 'Not public yet. No link or QR has been issued.'}
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1.5 sm:col-start-2 sm:justify-start lg:col-start-3 lg:justify-end">
        {published ? (
          <>
            <a
              href={url}
              target="_blank"
              rel="noreferrer"
              className="btn btn-ghost px-2.5 py-2 text-[11px]"
              title="Open public experience"
            >
              <ExternalLink size={13} /> Open
            </a>
            <button type="button" onClick={() => onCopy(experience.id, url)} className="btn btn-ghost px-2.5 py-2 text-[11px]">
              <Copy size={13} /> {copiedId === experience.id ? 'Copied' : 'Link'}
            </button>
            <button
              type="button"
              onClick={() => onDownloadQr(experience.id, url)}
              disabled={qrBusy === experience.id}
              className="btn btn-ghost px-2.5 py-2 text-[11px]"
            >
              {qrBusy === experience.id ? <LoaderCircle size={13} className="animate-spin" /> : <Download size={13} />} QR
            </button>
          </>
        ) : (
          <Link to="/create" className="btn btn-ghost px-2.5 py-2 text-[11px]">
            <Plus size={13} /> New
          </Link>
        )}
        <button
          type="button"
          onClick={() => onDelete(experience)}
          className="btn btn-quiet px-2 py-2 text-[11px] text-muted hover:text-danger"
          title="Delete experience"
          aria-label={`Delete ${experience.title || 'experience'}`}
        >
          <Trash2 size={14} />
        </button>
      </div>
    </article>
  );
}

export default function Dashboard() {
  useDocumentTitle('Your shelf');
  const [items, setItems] = useState([]);
  const [thumbs, setThumbs] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [pageError, setPageError] = useState('');
  const [copiedId, setCopiedId] = useState('');
  const [qrBusy, setQrBusy] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const rows = await listMyExperiences();
      setItems(rows);
      const paths = rows.filter((row) => row.image_path).map((row) => row.image_path);
      if (paths.length) {
        try {
          setThumbs(await getSignedUrls(STORAGE_BUCKETS.images, paths, 3600));
        } catch {
          setThumbs({});
        }
      }
    } catch (err) {
      setError(err?.message || 'We could not load your shelf.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const copy = async (id, url) => {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const field = document.createElement('textarea');
      field.value = url;
      document.body.appendChild(field);
      field.select();
      document.execCommand?.('copy');
      field.remove();
    }
    setCopiedId(id);
    window.setTimeout(() => setCopiedId(''), 2000);
  };

  const downloadQr = async (id, url) => {
    setQrBusy(id);
    setPageError('');
    try {
      await downloadQrPng(url, `ar-studio-${id.slice(0, 8)}-qr.png`);
    } catch {
      setPageError('The QR code could not be downloaded. Try again.');
    } finally {
      setQrBusy('');
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await deleteExperience(deleteTarget.id);
      setItems((current) => current.filter((row) => row.id !== deleteTarget.id));
      setDeleteTarget(null);
    } catch (err) {
      setDeleteError(err?.message || 'It could not be deleted. Try again.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="mx-auto max-w-page px-5 py-10 sm:px-8 sm:py-14">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="section-kicker">Your shelf</p>
          <h1 className="mt-4 font-display text-[clamp(2.2rem,5vw,3.4rem)] leading-[1.03] tracking-[-0.03em]">
            Small worlds, kept here.
          </h1>
          <p className="mt-3 max-w-lg text-sm leading-relaxed text-muted">
            Every published experience has one link and one QR code. Unpublished drafts stay private.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={load} disabled={loading} className="btn btn-ghost px-3 py-2.5 text-xs">
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> Refresh
          </button>
          <Link to="/create" className="btn btn-primary px-4 py-2.5 text-xs">
            <Plus size={14} /> Create new
          </Link>
        </div>
      </div>

      <div className="mt-8 flex items-center justify-between border-y border-line px-1 py-2.5">
        <p className="text-[10px] uppercase tracking-[0.16em] text-muted">
          {items.length} {items.length === 1 ? 'experience' : 'experiences'}
        </p>
        <MarginNote className="text-lg" rotate={-2}>
          your little collection
        </MarginNote>
      </div>

      {pageError && <div className="error-note mt-4">{pageError}</div>}

      {loading ? (
        <div className="flex min-h-[40vh] items-center justify-center">
          <div className="text-center">
            <LoaderCircle size={20} className="mx-auto animate-spin text-clay" />
            <p className="mt-3 font-hand text-2xl text-muted">Checking the shelf…</p>
          </div>
        </div>
      ) : error ? (
        <div className="mt-6">
          <ErrorPanel title="The shelf is out of reach." message={error} onRetry={load} />
        </div>
      ) : items.length === 0 ? (
        <div className="relative mt-10 border border-dashed border-[#cbbba7] bg-paper/50 px-6 py-16 text-center">
          <FrameDoodle className="mx-auto h-16 w-20 text-[#b7a48c]" />
          <h2 className="mt-5 font-display text-2xl">The shelf is empty.</h2>
          <p className="mx-auto mt-2 max-w-sm text-sm text-muted">
            Make your first experience: one image to scan, one video to bring it to life.
          </p>
          <Link to="/create" className="btn btn-primary mt-6 px-5 py-3 text-xs">
            Create your first experience <ArrowUpRight size={14} />
          </Link>
          <Spark className="absolute right-8 top-8 h-5 w-5 text-clay/70" />
        </div>
      ) : (
        <div className="mt-4 border border-line bg-paper">
          {items.map((experience) => (
            <ExperienceRow
              key={experience.id}
              experience={experience}
              thumbnail={thumbs[experience.image_path]}
              copiedId={copiedId}
              onCopy={copy}
              onDownloadQr={downloadQr}
              onDelete={(row) => {
                setDeleteError('');
                setDeleteTarget(row);
              }}
              qrBusy={qrBusy}
            />
          ))}
        </div>
      )}

      {items.length > 0 && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <p className="flex items-center gap-1.5 text-[10px] text-muted">
            <QrCode size={12} /> QR links never expire; the AR assets are delivered through short-lived signed links.
          </p>
          <Link to="/create" className="inline-flex items-center gap-1 text-[11px] text-ink underline decoration-line underline-offset-4 hover:decoration-ink">
            Make another <ArrowUpRight size={12} />
          </Link>
        </div>
      )}

      {deleteTarget && (
        <DeleteDialog
          experience={deleteTarget}
          busy={deleting}
          error={deleteError}
          onCancel={() => {
            if (!deleting) setDeleteTarget(null);
          }}
          onConfirm={confirmDelete}
        />
      )}
    </div>
  );
}
