import { ratioToNumber } from './constants';

export const CROP_MAX_ZOOM = 4;
export const CROP_MIN_ZOOM = 1;

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/**
 * Shared geometry for both the on-screen crop preview and the exported crop.
 * The viewport is always already locked to the chosen aspect ratio.
 */
export function cropMetrics({ imageWidth, imageHeight, viewportWidth, viewportHeight, zoom, panX, panY }) {
  const baseScale = Math.max(viewportWidth / imageWidth, viewportHeight / imageHeight);
  const scale = baseScale * clamp(zoom, CROP_MIN_ZOOM, CROP_MAX_ZOOM);
  const drawnWidth = imageWidth * scale;
  const drawnHeight = imageHeight * scale;
  const maxPanX = Math.max(0, (drawnWidth - viewportWidth) / 2);
  const maxPanY = Math.max(0, (drawnHeight - viewportHeight) / 2);
  const x = clamp(panX, -maxPanX, maxPanX);
  const y = clamp(panY, -maxPanY, maxPanY);
  const left = (viewportWidth - drawnWidth) / 2 + x;
  const top = (viewportHeight - drawnHeight) / 2 + y;

  return { scale, drawnWidth, drawnHeight, maxPanX, maxPanY, panX: x, panY: y, left, top };
}

export async function exportCroppedImage(image, { viewportWidth, viewportHeight, zoom, panX, panY, ratio, maxEdge = 2048 }) {
  const metrics = cropMetrics({
    imageWidth: image.naturalWidth || image.width,
    imageHeight: image.naturalHeight || image.height,
    viewportWidth,
    viewportHeight,
    zoom,
    panX,
    panY,
  });

  const sx = -metrics.left / metrics.scale;
  const sy = -metrics.top / metrics.scale;
  const sw = viewportWidth / metrics.scale;
  const sh = viewportHeight / metrics.scale;

  const aspect = ratioToNumber(ratio);
  let outWidth = Math.min(maxEdge, Math.max(720, Math.round(sw)));
  let outHeight = Math.round(outWidth / aspect);
  if (outHeight > maxEdge) {
    outHeight = maxEdge;
    outWidth = Math.round(outHeight * aspect);
  }

  const canvas = document.createElement('canvas');
  canvas.width = outWidth;
  canvas.height = outHeight;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('Your browser could not prepare the image crop.');

  // Warm paper instead of black behind any transparent PNG edges.
  ctx.fillStyle = '#FFFCF6';
  ctx.fillRect(0, 0, outWidth, outHeight);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, sx, sy, sw, sh, 0, 0, outWidth, outHeight);

  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob(
      (result) => (result ? resolve(result) : reject(new Error('We could not create the cropped image.'))),
      'image/jpeg',
      0.93,
    );
  });

  return {
    blob,
    width: outWidth,
    height: outHeight,
    aspect,
    dataUrl: canvas.toDataURL('image/jpeg', 0.86),
  };
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
