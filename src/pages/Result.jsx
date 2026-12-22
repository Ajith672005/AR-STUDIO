import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, LoaderCircle } from 'lucide-react';
import QRResult from '../components/QRResult';
import { ErrorPanel } from '../components/SetupNotice';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { STORAGE_BUCKETS, publicExperienceUrl, STATUS_LABELS } from '../lib/constants';
import { getMyExperience } from '../services/experienceService';
import { getSignedUrl } from '../services/storageService';

export default function Result() {
  const { id } = useParams();
  const [experience, setExperience] = useState(null);
  const [imageUrl, setImageUrl] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useDocumentTitle(experience?.title || 'Your experience');

  useEffect(() => {
    let mounted = true;
    let objectUrl = '';
    setLoading(true);

    getMyExperience(id)
      .then(async (row) => {
        if (!mounted) return;
        if (!row) {
          setError('That experience does not exist, or it belongs to another studio.');
          return;
        }
        setExperience(row);
        if (row.image_path && row.status === 'published') {
          try {
            const signed = await getSignedUrl(STORAGE_BUCKETS.images, row.image_path, 3600);
            if (mounted && signed) {
              objectUrl = signed;
              setImageUrl(signed);
            }
          } catch {
            // The QR and link still work even if the preview doesn't load.
          }
        }
      })
      .catch((err) => {
        if (mounted) setError(err?.message || 'We could not load that experience.');
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
      if (objectUrl.startsWith('blob:')) URL.revokeObjectURL(objectUrl);
    };
  }, [id]);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center px-5">
        <div className="text-center">
          <LoaderCircle size={22} className="mx-auto animate-spin text-clay" />
          <p className="mt-3 font-hand text-2xl text-muted">Folding the paper…</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-2xl px-5 py-16 sm:px-8">
        <ErrorPanel
          title="This result is out of reach."
          message={error}
          onRetry={() => window.location.reload()}
          retryLabel="Try again"
        />
      </div>
    );
  }

  if (!experience) return null;

  if (experience.status !== 'published') {
    return (
      <div className="mx-auto max-w-2xl px-5 py-16 sm:px-8">
        <div className="paper-panel p-6 sm:p-8">
          <p className="overline">Not published</p>
          <h1 className="mt-2 font-display text-3xl">This experience is still in the workshop.</h1>
          <p className="mt-3 text-sm text-muted">
            Its status is “{STATUS_LABELS[experience.status] || experience.status}”. No public link or QR code is issued
            until the target compiles and all files are stored.
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            <Link to="/dashboard" className="btn btn-primary px-4 py-2.5 text-xs">
              Back to your shelf
            </Link>
            <Link to="/create" className="btn btn-ghost px-4 py-2.5 text-xs">
              Create a new experience
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-page px-5 py-10 sm:px-8 sm:py-14">
      <div className="mb-6 flex items-center justify-between gap-4">
        <Link to="/dashboard" className="inline-flex items-center gap-1.5 text-[11px] text-muted hover:text-ink">
          <ArrowLeft size={13} /> Your shelf
        </Link>
        <span className="text-[10px] uppercase tracking-[0.16em] text-muted">The reveal</span>
      </div>
      <QRResult experience={experience} publicUrl={publicExperienceUrl(experience.id)} imageUrl={imageUrl} />
    </div>
  );
}
