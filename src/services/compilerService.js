/**
 * MindAR's documented in-browser compiler lives at
 * `mind-ar/src/image-target/compiler.js`. It is NOT part of the runtime
 * `mindar-image.prod.js` build. The compiler bundles TensorFlow.js and runs
 * its tracking-feature pass in an inline Web Worker.
 *
 * The service is loaded lazily so the ~1.5 MB compiler never reaches the
 * initial page load. Compilation runs on the final, already-cropped image.
 */
import { COMPILE_MAX_EDGE, MIN_TARGET_FEATURES } from '../lib/constants';

let compilerModulePromise = null;

export class TargetCompileError extends Error {
  constructor(message, code = 'compile') {
    super(message);
    this.name = 'TargetCompileError';
    this.code = code;
  }
}

function loadCompiler() {
  if (!compilerModulePromise) {
    compilerModulePromise = import('mind-ar/src/image-target/compiler.js').catch((error) => {
      compilerModulePromise = null;
      console.error('MindAR compiler failed to load', error);
      throw new TargetCompileError(
        'The AR compiler could not be loaded. Check your connection and try again.',
        'load',
      );
    });
  }
  return compilerModulePromise;
}

function withTimeout(promise, ms, message) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new TargetCompileError(message, 'timeout')), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/**
 * Normalise the cropped target: strip EXIF orientation, cap the long edge and
 * paint it on a canvas MindAR can read. Keeping the target around 1600px
 * balances tracking quality with browser memory.
 */
async function prepareTargetBitmap(blob) {
  let bitmap;
  try {
    bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' });
  } catch {
    throw new TargetCompileError('We could not decode the final image. Try another JPG or PNG.', 'decode');
  }

  const longest = Math.max(bitmap.width, bitmap.height);
  const scale = longest > COMPILE_MAX_EDGE ? COMPILE_MAX_EDGE / longest : 1;
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) {
    bitmap.close?.();
    throw new TargetCompileError('Your browser could not prepare the target image.', 'canvas');
  }
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close?.();

  if (Math.min(width, height) < 320) {
    throw new TargetCompileError(
      'The final image is too small to track. Use a higher-resolution image or a larger crop.',
      'dimensions',
    );
  }

  return { canvas, width, height };
}

function countFeatures(data) {
  const entry = data?.[0];
  if (!entry) return { matching: 0, tracking: 0, total: 0 };

  const matching = (entry.matchingData ?? []).reduce(
    (count, frame) => count + (frame?.maximaPoints?.length ?? 0) + (frame?.minimaPoints?.length ?? 0),
    0,
  );
  const tracking = (entry.trackingData ?? []).reduce(
    (count, frame) => count + (frame?.points?.length ?? 0),
    0,
  );
  return { matching, tracking, total: matching + tracking };
}

/**
 * Compile one final image into a MindAR `.mind` target.
 *
 * @param {Blob} imageBlob  final cropped image (JPEG/PNG/WebP)
 * @param {{onProgress?: (percent:number)=>void, timeoutMs?: number}} options
 * @returns {Promise<{blob: Blob, quality: object, width: number, height: number}>}
 */
export async function compileImageTarget(imageBlob, { onProgress, timeoutMs = 180000 } = {}) {
  if (!imageBlob) throw new TargetCompileError('Choose an image first.', 'missing');

  const { canvas, width, height } = await prepareTargetBitmap(imageBlob);
  onProgress?.(2);

  let Compiler;
  try {
    ({ Compiler } = await loadCompiler());
  } catch (error) {
    throw error instanceof TargetCompileError
      ? error
      : new TargetCompileError('The AR compiler could not be loaded.', 'load');
  }

  const compiler = new Compiler();
  let compileData;

  try {
    compileData = await withTimeout(
      compiler.compileImageTargets([canvas], (percent) => {
        // MindAR reports 0–100. Reserve a little room for export.
        const mapped = Math.min(97, Math.round(percent * 0.95));
        onProgress?.(mapped);
      }),
      timeoutMs,
      'Compilation took too long. Try a smaller or simpler image.',
    );
  } catch (error) {
    if (error instanceof TargetCompileError) throw error;
    throw new TargetCompileError(
      'MindAR could not compile this image. Try a sharper image with more contrast and detail.',
      'compile',
    );
  }

  const quality = countFeatures(compileData);
  if (quality.total < MIN_TARGET_FEATURES) {
    throw new TargetCompileError(
      'This image does not have enough visual detail to track reliably. Try a sharper, more textured image — flat colour or very blurry images are hard for a camera to recognise.',
      'quality',
    );
  }

  let buffer;
  try {
    buffer = await compiler.exportData();
  } catch {
    throw new TargetCompileError('The compiled target could not be exported. Try again.', 'export');
  }

  onProgress?.(100);

  return {
    blob: new Blob([buffer], { type: 'application/octet-stream' }),
    quality,
    width,
    height,
  };
}

export function sumFeaturePoints(dataList) {
  if (!Array.isArray(dataList)) return 0;
  return dataList.reduce((total, entry) => {
    const points =
      (entry.maximaPoints?.length ?? 0) + (entry.minimaPoints?.length ?? 0);
    return total + points;
  }, 0);
}
