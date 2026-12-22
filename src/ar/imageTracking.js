import { ratioToNumber } from '../lib/constants';
import {
  createVideoElement,
  createVideoPlane,
  waitForVideoMetadata,
} from './videoTexture';

let MindARThreePromise = null;

function loadMindAR() {
  if (!MindARThreePromise) {
    MindARThreePromise = import('mind-ar/dist/mindar-image-three.prod.js')
      .then((module) => module.MindARThree || window.MINDAR?.IMAGE?.MindARThree)
      .catch((error) => {
        MindARThreePromise = null;
        throw error;
      });
  }
  return MindARThreePromise;
}

export class CameraPermissionError extends Error {
  constructor(message, code = 'camera') {
    super(message);
    this.name = 'CameraPermissionError';
    this.code = code;
  }
}

export function describeCameraError(error) {
  const name = error?.name || '';
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return new CameraPermissionError(
      'Camera access was blocked. Allow camera access in your browser settings, then try again.',
      'denied',
    );
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return new CameraPermissionError(
      'No camera was found on this device. AR needs a rear-facing camera.',
      'not_found',
    );
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return new CameraPermissionError(
      'The camera is already in use by another app. Close it and try again.',
      'busy',
    );
  }
  if (name === 'OverconstrainedError') {
    return new CameraPermissionError('This device does not offer a compatible camera.', 'unsupported');
  }
  return new CameraPermissionError(
    'The camera could not be started. Check browser permissions and try again.',
    'unknown',
  );
}

/**
 * Ask for camera permission in the click handler so we can produce a precise,
 * human error. MindAR then reuses the granted permission.
 */
export async function requestCameraPermission() {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new CameraPermissionError(
      'This browser does not support camera access. On iPhone, use Safari. On Android, use Chrome.',
      'unsupported',
    );
  }
  if (!window.isSecureContext && window.location.hostname !== 'localhost') {
    throw new CameraPermissionError(
      'Camera access requires HTTPS. Open the published AR STUDIO link instead.',
      'insecure',
    );
  }

  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: 'environment' } },
    });
  } catch (error) {
    throw describeCameraError(error);
  } finally {
    stream?.getTracks().forEach((track) => track.stop());
  }

  // Give mobile browsers a beat to release the preview stream.
  await new Promise((resolve) => setTimeout(resolve, 120));
}

/**
 * Build and start one isolated MindAR session.
 * Returns a controller with video controls and a strict dispose().
 */
export async function startImageTrackingSession({
  container,
  targetUrl,
  videoUrl,
  aspectRatio,
  cropSettings = {},
  onTargetFound,
  onTargetLost,
  onVideoReady,
  onVideoBlocked,
  onVideoError,
}) {
  const MindARThreeClass = await loadMindAR();
  if (!MindARThreeClass) throw new Error('The AR engine could not be loaded. Refresh and try again.');

  const video = createVideoElement(videoUrl);
  container.appendChild(video);

  let videoMeta;
  try {
    videoMeta = await waitForVideoMetadata(video);
  } catch (error) {
    video.pause();
    video.removeAttribute('src');
    video.load();
    video.remove();
    throw error;
  }

  // The .mind target was compiled from the final image, so its real pixel
  // aspect is authoritative. Fall back to the nominal frame ratio.
  const storedImageWidth = Number(cropSettings?.image?.width);
  const storedImageHeight = Number(cropSettings?.image?.height);
  const targetAspect =
    storedImageWidth > 0 && storedImageHeight > 0
      ? storedImageWidth / storedImageHeight
      : ratioToNumber(aspectRatio);
  const plane = createVideoPlane({
    video,
    targetAspect,
    // Always cover the target: the printed/uploaded image must disappear under
    // the video, never peek through letterboxed gaps.
    videoFit: 'cover',
    cropSettings: {
      ...cropSettings,
      videoWidth: videoMeta.width,
      videoHeight: videoMeta.height,
    },
  });

  let mindar;
  try {
    mindar = new MindARThreeClass({
      container,
      imageTargetSrc: targetUrl,
      maxTrack: 1,
      uiLoading: 'no',
      uiScanning: 'no',
      uiError: 'no',
      // MindAR's own pose-filter defaults (0.001 / 1000). The adaptive beta is
      // what lets the plane follow fast camera motion immediately; a tiny beta
      // (like 0.01) locks the cutoff near zero and makes the overlay lag far
      // behind the target whenever the camera moves.
      filterMinCF: 0.001,
      filterBeta: 1000,
      warmupTolerance: 4,
      // Hide the overlay quickly once tracking is lost instead of leaving it
      // frozen at a stale pose, offset from the image.
      missTolerance: 3,
    });
  } catch {
    plane.dispose();
    video.remove();
    throw new Error('This browser could not create the WebGL AR view.');
  }

  const { renderer, scene, camera } = mindar;
  const anchor = mindar.addAnchor(0);
  anchor.group.add(plane.mesh);
  anchor.group.visible = false;

  // The stage is an aspect-ratio box whose size changes with the viewport (and
  // with mobile browser chrome). MindAR only listens to window resize, so keep
  // its camera/canvas sizing in sync with the container itself.
  let resizeObserver = null;
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => {
      try {
        mindar.resize();
      } catch {
        // Ignore transient sizes before the camera element exists.
      }
    });
    resizeObserver.observe(container);
  }

  let disposed = false;
  let intendedPlaying = true;
  let soundOn = false;

  const tryPlay = async () => {
    if (disposed) return;
    try {
      await video.play();
      onVideoReady?.();
    } catch {
      if (!video.muted) {
        video.muted = true;
        try {
          await video.play();
          onVideoReady?.();
          return;
        } catch {
          // Fall through to the tap prompt.
        }
      }
      intendedPlaying = false;
      onVideoBlocked?.();
    }
  };

  anchor.onTargetFound = () => {
    onTargetFound?.();
    if (intendedPlaying) {
      video.muted = !soundOn;
      tryPlay();
    }
    if (soundOn) video.muted = false;
  };

  anchor.onTargetLost = () => {
    onTargetLost?.();
    video.pause();
  };

  const handleVideoError = () => {
    onVideoError?.('The video could not be played. The experience link may have expired — reload the page to continue.');
  };
  video.addEventListener('error', handleVideoError);

  const start = async () => {
    try {
      await mindar.start();
      if (disposed) {
        safeStop(mindar);
        return;
      }
      renderer.setAnimationLoop(() => {
        if (!disposed) renderer.render(scene, camera);
      });
      renderer.render(scene, camera);
    } catch {
      if (!disposed) {
        let permission = 'unknown';
        try {
          permission = (await navigator.permissions?.query({ name: 'camera' }))?.state || 'unknown';
        } catch {
          // The Permissions API does not support camera in every browser.
        }
        throw new CameraPermissionError(
          permission === 'denied'
            ? 'Camera access is blocked. Allow it in your browser settings, then reload the experience.'
            : 'The AR scene did not start. The target may have expired, or another app may be using the camera. Reload and try again.',
          permission === 'denied' ? 'denied' : 'start',
        );
      }
    }
  };

  const safeStop = (instance) => {
    try {
      instance.renderer?.setAnimationLoop?.(null);
    } catch {
      // Ignore.
    }
    try {
      instance.controller?.stopProcessVideo?.();
    } catch {
      // The controller may not have started.
    }
    try {
      instance.video?.srcObject?.getTracks?.().forEach((track) => track.stop());
    } catch {
      // Ignore.
    }
    try {
      instance.video?.remove?.();
    } catch {
      // Ignore.
    }
    try {
      instance.renderer?.dispose?.();
    } catch {
      // Ignore.
    }
  };

  const dispose = () => {
    if (disposed) return;
    disposed = true;
    resizeObserver?.disconnect();
    resizeObserver = null;
    video.removeEventListener('error', handleVideoError);
    try {
      video.pause();
    } catch {
      // Ignore.
    }
    safeStop(mindar);
    plane.dispose();
    try {
      video.removeAttribute('src');
      video.load();
    } catch {
      // Ignore.
    }
    video.remove();
    // The MindAR canvas and camera video live inside the container, but the
    // React container is removed on unmount. Clear it defensively too.
    try {
      while (container.firstChild) container.removeChild(container.firstChild);
    } catch {
      // Ignore.
    }
  };

  return {
    start,
    dispose,
    video,
    videoMeta,
    setSound(enabled) {
      soundOn = Boolean(enabled);
      if (video) video.muted = !soundOn;
    },
    play() {
      intendedPlaying = true;
      soundOn = !video.muted;
      video.play().catch(() => onVideoBlocked?.('Tap the play button to start the video.'));
    },
    pause() {
      intendedPlaying = false;
      video.pause();
    },
    replay() {
      intendedPlaying = true;
      if (video) {
        video.currentTime = 0;
        video.play().catch(() => onVideoBlocked?.('Tap the play button to start the video.'));
      }
    },
    isPlaying() {
      return Boolean(video && !video.paused);
    },
  };
}
