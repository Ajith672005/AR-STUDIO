export const APP_NAME = 'AR STUDIO';

export const RATIOS = [
  {
    value: '1:1',
    label: 'Square',
    short: '1:1',
    width: 1,
    height: 1,
    note: 'Posters, prints, album covers',
  },
  {
    value: '4:3',
    label: 'Standard',
    short: '4:3',
    width: 4,
    height: 3,
    note: 'Photos, postcards, book covers',
  },
  {
    value: '9:16',
    label: 'Portrait',
    short: '9:16',
    width: 9,
    height: 16,
    note: 'Phone-first artwork, tall prints',
  },
  {
    value: '16:9',
    label: 'Widescreen',
    short: '16:9',
    width: 16,
    height: 9,
    note: 'Landscapes, screens, murals',
  },
];

export const ASPECT_VALUES = RATIOS.map((r) => r.value);

export const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
export const MAX_VIDEO_BYTES = 120 * 1024 * 1024;
export const MAX_TARGET_BYTES = 80 * 1024 * 1024;

export const MIN_IMAGE_EDGE = 480;
export const MIN_VIDEO_EDGE = 240;
export const COMPILE_MAX_EDGE = 1600;

export const IMAGE_ACCEPT = ['image/jpeg', 'image/png', 'image/webp'];
export const VIDEO_ACCEPT = ['video/mp4', 'video/webm'];

// A supported image must be within 0.5% of its nominal ratio. This absorbs
// one-pixel rounding in real exports while keeping the AR plane in step with
// the printed target (no visible stretching).
export const RATIO_TOLERANCE = 0.005;
export const MIN_TARGET_FEATURES = 36;

export function ratioToNumber(value) {
  const ratio = RATIOS.find((r) => r.value === value);
  if (!ratio) return 1;
  return ratio.width / ratio.height;
}

export function ratioFromNumber(width, height) {
  if (!width || !height) return 1;
  return width / height;
}

export function ratioLabel(value) {
  return RATIOS.find((r) => r.value === value)?.label ?? value;
}

export function matchApprovedRatio(width, height, tolerance = RATIO_TOLERANCE) {
  if (!width || !height) return null;
  const actual = width / height;
  let best = null;
  for (const ratio of RATIOS) {
    const target = ratio.width / ratio.height;
    const diff = Math.abs(actual - target) / target;
    if (!best || diff < best.diff) best = { value: ratio.value, diff };
  }
  return best && best.diff <= tolerance ? best.value : null;
}

export function closestRatio(width, height) {
  if (!width || !height) return '1:1';
  const actual = width / height;
  return (
    RATIOS.reduce((best, ratio) => {
      const diff = Math.abs(actual - ratio.width / ratio.height);
      return diff < best.diff ? { value: ratio.value, diff } : best;
    }, { value: '1:1', diff: Infinity }).value ?? '1:1'
  );
}

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** i;
  return `${value >= 10 || i === 0 ? Math.round(value) : value.toFixed(1)} ${units[i]}`;
}

export function formatDate(value) {
  if (!value) return '—';
  try {
    return new Intl.DateTimeFormat(undefined, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(new Date(value));
  } catch {
    return '—';
  }
}

export function formatDuration(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '';
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function publicExperienceUrl(id) {
  const configured = (import.meta.env.VITE_PUBLIC_APP_URL || '').replace(/\/$/, '');
  const runtimeBase =
    typeof window !== 'undefined'
      ? `${window.location.origin}${(import.meta.env.BASE_URL || '/').replace(/\/$/, '')}`
      : 'https://ar-studio.example';
  return `${configured || runtimeBase}/ar/${id}`;
}

export const STATUS_LABELS = {
  draft: 'Draft',
  processing: 'Processing',
  published: 'Published',
  failed: 'Failed',
  archived: 'Archived',
};

export const STORAGE_BUCKETS = {
  images: 'ar-images',
  videos: 'ar-videos',
  targets: 'ar-targets',
};

export const COMPILE_STAGES = [
  { key: 'preparing', label: 'Preparing image' },
  { key: 'analysing', label: 'Analysing image' },
  { key: 'compiling', label: 'Compiling target' },
  { key: 'uploading', label: 'Uploading files' },
  { key: 'saving', label: 'Saving experience' },
  { key: 'qr', label: 'Generating QR code' },
];
