export interface ExperienceRow {
  id: string;
  user_id: string;
  title: string;
  image_path: string;
  video_path: string;
  target_path: string;
  aspect_ratio: string;
  video_fit: string;
  crop_settings: Record<string, unknown> | null;
  status: string;
  created_at: string;
  updated_at: string;
  published_at: string | null;
}

/** Public API shape. Snake_case database columns never reach the browser. */
export function serializeExperience(row: ExperienceRow) {
  return {
    id: row.id,
    title: row.title,
    aspectRatio: row.aspect_ratio,
    videoFit: row.video_fit,
    cropSettings: row.crop_settings ?? {},
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    publishedAt: row.published_at,
  };
}
