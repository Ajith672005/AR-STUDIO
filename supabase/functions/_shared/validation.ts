export const ASPECT_RATIOS = ['1:1', '4:3', '9:16', '16:9'] as const;
export const VIDEO_FITS = ['cover', 'contain'] as const;

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_PATTERN.test(value);
}

/** `<user>/<experience>/original-image.(jpg|jpeg|png|webp)` */
export function isExpectedImagePath(path: string, userId: string, experienceId: string): boolean {
  return new RegExp(
    `^${escapeRegex(userId)}/${escapeRegex(experienceId)}/original-image\\.(jpg|jpeg|png|webp)$`,
  ).test(path);
}

/** `<user>/<experience>/video.(mp4|webm)` */
export function isExpectedVideoPath(path: string, userId: string, experienceId: string): boolean {
  return new RegExp(
    `^${escapeRegex(userId)}/${escapeRegex(experienceId)}/video\\.(mp4|webm)$`,
  ).test(path);
}

/** `<user>/<experience>/target.mind` — exact, no variants. */
export function isExpectedTargetPath(path: string, userId: string, experienceId: string): boolean {
  return path === `${userId}/${experienceId}/target.mind`;
}

export function isAspectRatio(value: unknown): boolean {
  return typeof value === 'string' && (ASPECT_RATIOS as readonly string[]).includes(value);
}

export function isVideoFit(value: unknown): boolean {
  return typeof value === 'string' && (VIDEO_FITS as readonly string[]).includes(value);
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
