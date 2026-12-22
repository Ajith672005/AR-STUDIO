/**
 * Scale-aware adaptive pose smoothing for MindAR.
 *
 * MindAR's built-in one-euro filter runs every element of the 4x4 anchor
 * matrix through a single `beta`. The matrix mixes pixel-sized translation
 * (hundreds of units) with rotation elements in [-1, 1], so one beta can never
 * suit both channels: rotation either lags behind or jitters.
 *
 * This filter keeps MindAR's `{ filter(t, matrix), reset() }` interface but
 * splits the pose into:
 *   - translation, normalised by the marker's pixel size (target widths)
 *   - scale (relative)
 *   - orientation (quaternion, radians)
 * and adapts each channel's cutoff to its own speed. At rest it smooths
 * heavily; during real motion it opens up to stay responsive.
 */

const DERIVATIVE_CUTOFF = 1; // Hz — low-pass applied to the speed estimate

const DEFAULT_OPTIONS = {
  // Cutoff (Hz) while still, plus how quickly it opens with speed.
  positionMinCutoff: 0.45,
  positionBeta: 22, // per target-width / second
  rotationMinCutoff: 0.4,
  rotationBeta: 4, // per radian / second
};

const smoothingFactor = (dt, cutoff) => {
  const r = 2 * Math.PI * cutoff * dt;
  return r / (r + 1);
};

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function copyMatrix(matrix) {
  return [
    matrix[0], matrix[1], matrix[2], matrix[3],
    matrix[4], matrix[5], matrix[6], matrix[7],
    matrix[8], matrix[9], matrix[10], matrix[11],
    matrix[12], matrix[13], matrix[14], matrix[15],
  ];
}

function basisToQuaternion(c0, c1, c2) {
  const m00 = c0[0], m10 = c0[1], m20 = c0[2];
  const m01 = c1[0], m11 = c1[1], m21 = c1[2];
  const m02 = c2[0], m12 = c2[1], m22 = c2[2];
  const trace = m00 + m11 + m22;
  let x;
  let y;
  let z;
  let w;

  if (trace > 0) {
    const s = Math.sqrt(trace + 1) * 2;
    w = 0.25 * s;
    x = (m21 - m12) / s;
    y = (m02 - m20) / s;
    z = (m10 - m01) / s;
  } else if (m00 > m11 && m00 > m22) {
    const s = Math.sqrt(1 + m00 - m11 - m22) * 2;
    w = (m21 - m12) / s;
    x = 0.25 * s;
    y = (m01 + m10) / s;
    z = (m02 + m20) / s;
  } else if (m11 > m22) {
    const s = Math.sqrt(1 + m11 - m00 - m22) * 2;
    w = (m02 - m20) / s;
    x = (m01 + m10) / s;
    y = 0.25 * s;
    z = (m12 + m21) / s;
  } else {
    const s = Math.sqrt(1 + m22 - m00 - m11) * 2;
    w = (m10 - m01) / s;
    x = (m02 + m20) / s;
    y = (m12 + m21) / s;
    z = 0.25 * s;
  }

  const length = Math.hypot(x, y, z, w) || 1;
  return [x / length, y / length, z / length, w / length];
}

function quaternionToBasis(q) {
  const [x, y, z, w] = q;
  const xx = x * x;
  const yy = y * y;
  const zz = z * z;
  const xy = x * y;
  const xz = x * z;
  const yz = y * z;
  const wx = w * x;
  const wy = w * y;
  const wz = w * z;
  return {
    c0: [1 - 2 * (yy + zz), 2 * (xy + wz), 2 * (xz - wy)],
    c1: [2 * (xy - wz), 1 - 2 * (xx + zz), 2 * (yz + wx)],
    c2: [2 * (xz + wy), 2 * (yz - wx), 1 - 2 * (xx + yy)],
  };
}

function readPose(matrix) {
  if (!matrix || matrix.length !== 16) return null;

  const c0x = matrix[0], c0y = matrix[1], c0z = matrix[2];
  const c1x = matrix[4], c1y = matrix[5], c1z = matrix[6];
  const c2x = matrix[8], c2y = matrix[9], c2z = matrix[10];
  const l0 = Math.hypot(c0x, c0y, c0z);
  const l1 = Math.hypot(c1x, c1y, c1z);
  const l2 = Math.hypot(c2x, c2y, c2z);
  const scale = (l0 + l1 + l2) / 3;
  if (!(scale > 1e-6) || !(l0 > 1e-6) || !(l1 > 1e-6) || !(l2 > 1e-6)) return null;

  // Normalise the columns so the rotation is extracted independently of scale.
  const orientation = basisToQuaternion(
    [c0x / l0, c0y / l0, c0z / l0],
    [c1x / l1, c1y / l1, c1z / l1],
    [c2x / l2, c2y / l2, c2z / l2],
  );

  return {
    scale,
    orientation,
    // Target-width units: identical smoothing regardless of camera resolution.
    position: [matrix[12] / scale, matrix[13] / scale, matrix[14] / scale],
  };
}

function compose(matrix, orientation, scale, position) {
  const { c0, c1, c2 } = quaternionToBasis(orientation);
  return [
    c0[0] * scale, c0[1] * scale, c0[2] * scale, 0,
    c1[0] * scale, c1[1] * scale, c1[2] * scale, 0,
    c2[0] * scale, c2[1] * scale, c2[2] * scale, 0,
    position[0] * scale, position[1] * scale, position[2] * scale, 1,
  ];
}

export class AdaptivePoseFilter {
  constructor(options = {}) {
    this.options = { ...DEFAULT_OPTIONS, ...options };
    this.reset();
  }

  reset() {
    this.initialized = false;
    this.tPrev = 0;
    this.position = null;
    this.orientation = null;
    this.scale = 0;
    this.rawPosition = null;
    this.rawOrientation = null;
    this.rawScale = 0;
    this.positionVelocity = null;
    this.rotationVelocity = 0;
    this.scaleVelocity = 0;
  }

  filter(t, matrix) {
    const pose = readPose(matrix);
    // Unexpected shape — pass MindAR's matrix through untouched.
    if (!pose) return copyMatrix(matrix);

    if (!this.initialized) {
      this.initialized = true;
      this.tPrev = t;
      this.position = pose.position.slice();
      this.orientation = pose.orientation.slice();
      this.scale = pose.scale;
      this.rawPosition = pose.position.slice();
      this.rawOrientation = pose.orientation.slice();
      this.rawScale = pose.scale;
      this.positionVelocity = [0, 0, 0];
      this.rotationVelocity = 0;
      this.scaleVelocity = 0;
      return copyMatrix(matrix);
    }

    const dtMs = t - this.tPrev;
    if (!(dtMs > 0) || dtMs > 500) {
      // First frame, or a long stall: snap to the new pose instead of
      // interpolating across the gap.
      this.initialized = false;
      return this.filter(t, matrix);
    }

    const dt = dtMs / 1000;
    const { positionMinCutoff, positionBeta, rotationMinCutoff, rotationBeta } = this.options;
    const derivativeAlpha = smoothingFactor(dt, DERIVATIVE_CUTOFF);

    // --- Translation -------------------------------------------------------
    let positionSpeedSq = 0;
    for (let i = 0; i < 3; i += 1) {
      const derivative = (pose.position[i] - this.rawPosition[i]) / dt;
      this.positionVelocity[i] += derivativeAlpha * (derivative - this.positionVelocity[i]);
      positionSpeedSq += this.positionVelocity[i] * this.positionVelocity[i];
    }
    const positionAlpha = smoothingFactor(
      dt,
      positionMinCutoff + positionBeta * Math.sqrt(positionSpeedSq),
    );
    for (let i = 0; i < 3; i += 1) {
      this.position[i] += positionAlpha * (pose.position[i] - this.position[i]);
    }

    // --- Scale -------------------------------------------------------------
    const scaleDerivative = (pose.scale - this.rawScale) / Math.max(this.rawScale, 1e-6) / dt;
    this.scaleVelocity += derivativeAlpha * (scaleDerivative - this.scaleVelocity);
    const scaleAlpha = smoothingFactor(
      dt,
      positionMinCutoff + positionBeta * Math.abs(this.scaleVelocity),
    );
    this.scale += scaleAlpha * (pose.scale - this.scale);

    // --- Orientation -------------------------------------------------------
    const rawDot = clamp(
      pose.orientation[0] * this.rawOrientation[0] +
        pose.orientation[1] * this.rawOrientation[1] +
        pose.orientation[2] * this.rawOrientation[2] +
        pose.orientation[3] * this.rawOrientation[3],
      -1,
      1,
    );
    const angularSpeed = (2 * Math.acos(Math.abs(rawDot))) / dt;
    this.rotationVelocity += derivativeAlpha * (angularSpeed - this.rotationVelocity);
    const rotationAlpha = smoothingFactor(
      dt,
      rotationMinCutoff + rotationBeta * this.rotationVelocity,
    );

    // Keep raw and smoothed quaternions on the same hemisphere before blending.
    const smoothDot =
      this.orientation[0] * pose.orientation[0] +
      this.orientation[1] * pose.orientation[1] +
      this.orientation[2] * pose.orientation[2] +
      this.orientation[3] * pose.orientation[3];
    const sign = smoothDot < 0 ? -1 : 1;
    let qLength = 0;
    const next = [0, 0, 0, 0];
    for (let i = 0; i < 4; i += 1) {
      next[i] = this.orientation[i] + rotationAlpha * (sign * pose.orientation[i] - this.orientation[i]);
      qLength += next[i] * next[i];
    }
    qLength = Math.sqrt(qLength) || 1;
    for (let i = 0; i < 4; i += 1) this.orientation[i] = next[i] / qLength;

    // Remember the raw pose for the next velocity estimate.
    this.tPrev = t;
    this.rawPosition[0] = pose.position[0];
    this.rawPosition[1] = pose.position[1];
    this.rawPosition[2] = pose.position[2];
    this.rawOrientation[0] = pose.orientation[0];
    this.rawOrientation[1] = pose.orientation[1];
    this.rawOrientation[2] = pose.orientation[2];
    this.rawOrientation[3] = pose.orientation[3];
    this.rawScale = pose.scale;

    return compose(matrix, this.orientation, this.scale, this.position);
  }
}

/**
 * Replace MindAR's per-element pose filter on every tracking state with the
 * scale-aware filter above. Safe to call after `mindar.start()`; MindAR reads
 * `state.filter` for each update, so the swap takes effect on the next frame.
 * Returns true when at least one state was updated.
 */
export function installAdaptivePoseFilter(mindar, options) {
  try {
    const states = mindar?.controller?.trackingStates;
    if (!Array.isArray(states) || states.length === 0) return false;
    let installed = false;
    for (const state of states) {
      if (!state) continue;
      state.filter = new AdaptivePoseFilter(options);
      installed = true;
    }
    return installed;
  } catch {
    return false;
  }
}
