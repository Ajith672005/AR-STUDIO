import * as THREE from 'three';

const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/**
 * The target defines the *plane*; the video defines the pixels inside it.
 * - cover: crop the video inside the target-shaped plane (never stretch).
 * - contain: show the whole video inside the target-shaped plane, with the
 *   real printed image visible in the letterbox gaps (alpha = 0).
 */
const fragmentShader = /* glsl */ `
  precision highp float;

  uniform sampler2D uVideo;
  uniform float uVideoAspect;
  uniform float uTargetAspect;
  uniform float uFit;      // 0 = cover, 1 = contain
  uniform vec2 uOffset;    // -1..1 normalised crop shift (cover)
  uniform float uOpacity;

  varying vec2 vUv;

  void main() {
    float videoAspect = max(uVideoAspect, 0.0001);
    float targetAspect = max(uTargetAspect, 0.0001);
    vec2 uv = vUv;

    if (uFit > 0.5) {
      float visibleWidth = 1.0;
      float visibleHeight = 1.0;
      if (videoAspect > targetAspect) {
        visibleHeight = targetAspect / videoAspect;
      } else {
        visibleWidth = videoAspect / targetAspect;
      }
      vec2 minUv = vec2((1.0 - visibleWidth) * 0.5, (1.0 - visibleHeight) * 0.5);
      vec2 maxUv = vec2(1.0 - minUv.x, 1.0 - minUv.y);

      if (uv.x < minUv.x || uv.x > maxUv.x || uv.y < minUv.y || uv.y > maxUv.y) {
        gl_FragColor = vec4(0.0);
        return;
      }

      vec2 local = (uv - minUv) / vec2(visibleWidth, visibleHeight);
      gl_FragColor = texture2D(uVideo, local);
      gl_FragColor.a *= uOpacity;
      return;
    }

    vec2 scale = vec2(1.0);
    if (videoAspect > targetAspect) {
      scale.x = targetAspect / videoAspect;
    } else {
      scale.y = videoAspect / targetAspect;
    }

    vec2 maxOffset = (vec2(1.0) - scale) * 0.5;
    vec2 shift = clamp(uOffset, -1.0, 1.0) * maxOffset;
    vec2 videoUv = (uv - 0.5) * scale + 0.5 + shift;
    videoUv = clamp(videoUv, vec2(0.0), vec2(1.0));

    gl_FragColor = texture2D(uVideo, videoUv);
    gl_FragColor.a *= uOpacity;
  }
`;

export function createVideoElement(url) {
  const video = document.createElement('video');
  video.crossOrigin = 'anonymous';
  video.src = url;
  video.muted = true;
  video.defaultMuted = true;
  video.loop = true;
  video.playsInline = true;
  video.setAttribute('playsinline', '');
  video.setAttribute('webkit-playsinline', '');
  video.preload = 'auto';
  video.style.position = 'absolute';
  video.style.width = '1px';
  video.style.height = '1px';
  video.style.opacity = '0';
  video.style.pointerEvents = 'none';
  video.style.left = '0';
  video.style.top = '0';
  video.load();
  return video;
}

export function waitForVideoMetadata(video, timeoutMs = 20000) {
  if (video.readyState >= 1 && video.videoWidth) {
    return Promise.resolve({ width: video.videoWidth, height: video.videoHeight });
  }
  return new Promise((resolve, reject) => {
    let timer;
    const cleanup = () => {
      window.clearTimeout(timer);
      video.removeEventListener('loadedmetadata', onLoaded);
      video.removeEventListener('error', onError);
    };
    const onLoaded = () => {
      if (!video.videoWidth || !video.videoHeight) {
        cleanup();
        reject(new Error('The video has no picture data.'));
        return;
      }
      cleanup();
      resolve({ width: video.videoWidth, height: video.videoHeight });
    };
    const onError = () => {
      cleanup();
      reject(new Error('The video could not be loaded. The link may have expired.'));
    };
    timer = window.setTimeout(() => {
      cleanup();
      reject(new Error('Loading the video took too long. Check your connection and retry.'));
    }, timeoutMs);
    video.addEventListener('loadedmetadata', onLoaded);
    video.addEventListener('error', onError);
  });
}

export function createVideoPlane({ video, targetAspect, videoFit = 'cover', cropSettings = {} }) {
  const geometry = new THREE.PlaneGeometry(1, 1 / targetAspect, 1, 1);
  const texture = new THREE.VideoTexture(video);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;

  const initialVideoAspect =
    cropSettings.videoWidth && cropSettings.videoHeight
      ? cropSettings.videoWidth / cropSettings.videoHeight
      : video.videoWidth && video.videoHeight
        ? video.videoWidth / video.videoHeight
        : targetAspect;

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uVideo: { value: texture },
      uVideoAspect: { value: initialVideoAspect },
      uTargetAspect: { value: targetAspect },
      uFit: { value: videoFit === 'contain' ? 1 : 0 },
      uOffset: {
        value: new THREE.Vector2(
          Number(cropSettings.offsetX) || 0,
          -(Number(cropSettings.offsetY) || 0),
        ),
      },
      uOpacity: { value: 1 },
    },
    vertexShader,
    fragmentShader,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = 2;

  const setVideoAspect = (width, height) => {
    if (!width || !height) return;
    material.uniforms.uVideoAspect.value = width / height;
    material.needsUpdate = true;
  };

  setVideoAspect(video.videoWidth, video.videoHeight);

  const dispose = () => {
    geometry.dispose();
    material.dispose();
    texture.dispose();
  };

  return {
    mesh,
    material,
    texture,
    setVideoAspect,
    setFit: (fit) => {
      material.uniforms.uFit.value = fit === 'contain' ? 1 : 0;
    },
    setOffset: (x, y) => {
      material.uniforms.uOffset.value.set(Number(x) || 0, -(Number(y) || 0));
    },
    dispose,
  };
}
