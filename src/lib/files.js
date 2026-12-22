import {
  IMAGE_ACCEPT,
  MAX_IMAGE_BYTES,
  MAX_VIDEO_BYTES,
  MIN_IMAGE_EDGE,
  MIN_VIDEO_EDGE,
  VIDEO_ACCEPT,
  formatBytes,
  matchApprovedRatio,
  closestRatio,
  RATIO_TOLERANCE,
} from './constants';
import { sniffFileType } from './browser';

export class ValidationError extends Error {
  constructor(message, code = 'invalid') {
    super(message);
    this.name = 'ValidationError';
    this.code = code;
  }
}

export async function validateImageFile(file) {
  if (!file) throw new ValidationError('Please choose an image.', 'missing');
  if (file.size > MAX_IMAGE_BYTES) {
    throw new ValidationError(
      `That image is ${formatBytes(file.size)}. The limit is ${formatBytes(MAX_IMAGE_BYTES)}.`,
      'too_large',
    );
  }

  const sniff = await sniffFileType(file);
  if (sniff.kind !== 'image' || !IMAGE_ACCEPT.includes(sniff.mime)) {
    throw new ValidationError(
      'That file is not a JPG, PNG or WebP image. Please choose a different image.',
      'type',
    );
  }

  const { width, height } = await readImageSize(file);
  if (!width || !height) {
    throw new ValidationError('We could not read this image. It may be damaged.', 'metadata');
  }
  if (Math.min(width, height) < MIN_IMAGE_EDGE) {
    throw new ValidationError(
      `This image is only ${width} × ${height}px. Use at least ${MIN_IMAGE_EDGE}px on the short edge so the AR target has enough detail.`,
      'too_small',
    );
  }

  const approved = matchApprovedRatio(width, height, RATIO_TOLERANCE);
  return {
    kind: 'image',
    file,
    mime: sniff.mime,
    width,
    height,
    aspect: width / height,
    approvedRatio: approved,
    suggestedRatio: closestRatio(width, height),
    needsCrop: !approved,
  };
}

export async function validateVideoFile(file) {
  if (!file) throw new ValidationError('Please choose a video.', 'missing');
  if (file.size > MAX_VIDEO_BYTES) {
    throw new ValidationError(
      `That video is ${formatBytes(file.size)}. The limit is ${formatBytes(MAX_VIDEO_BYTES)}.`,
      'too_large',
    );
  }

  const sniff = await sniffFileType(file);
  if (sniff.kind !== 'video' || !VIDEO_ACCEPT.includes(sniff.mime)) {
    throw new ValidationError('That file is not an MP4 or WebM video.', 'type');
  }

  const meta = await readVideoMetadata(file);
  if (!meta.width || !meta.height) {
    throw new ValidationError('We could not read this video. It may be damaged or use an unsupported codec.', 'metadata');
  }
  if (Math.min(meta.width, meta.height) < MIN_VIDEO_EDGE) {
    throw new ValidationError(
      `This video is only ${meta.width} × ${meta.height}px. Use at least ${MIN_VIDEO_EDGE}px on the short edge.`,
      'too_small',
    );
  }

  const approved = matchApprovedRatio(meta.width, meta.height, RATIO_TOLERANCE);
  if (!approved) {
    throw new ValidationError(
      `This video is ${meta.width} × ${meta.height}px. AR STUDIO accepts 1:1, 4:3, 9:16 and 16:9 videos. Re-export the video at one of those proportions.`,
      'aspect',
    );
  }

  return {
    kind: 'video',
    file,
    mime: sniff.mime,
    width: meta.width,
    height: meta.height,
    duration: meta.duration,
    aspect: meta.width / meta.height,
    approvedRatio: approved,
  };
}

export function readImageSize(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const result = { width: img.naturalWidth, height: img.naturalHeight };
      URL.revokeObjectURL(url);
      resolve(result);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new ValidationError('We could not open that image.', 'decode'));
    };
    img.src = url;
  });
}

export function readVideoMetadata(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;

    const cleanup = () => {
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(url);
    };

    const timer = window.setTimeout(() => {
      cleanup();
      reject(new ValidationError('Reading the video took too long. Try a smaller file.', 'timeout'));
    }, 20000);

    video.onloadedmetadata = () => {
      window.clearTimeout(timer);
      const playable = !file.type || video.canPlayType(file.type) !== '';
      const result = {
        width: video.videoWidth,
        height: video.videoHeight,
        duration: video.duration,
        playable,
      };
      cleanup();
      resolve(result);
    };
    video.onerror = () => {
      window.clearTimeout(timer);
      cleanup();
      reject(new ValidationError('Your browser could not read this video codec. Try an H.264 MP4.', 'codec'));
    };
    video.src = url;
  });
}

export async function fileToImageElement(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = 'async';
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = () => reject(new ValidationError('We could not open that image.', 'decode'));
      img.src = url;
    });
    return img;
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

export function objectUrl(file) {
  return URL.createObjectURL(file);
}

export function revoke(url) {
  if (url && url.startsWith('blob:')) URL.revokeObjectURL(url);
}
