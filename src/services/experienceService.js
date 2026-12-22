import { requireSupabase } from './supabase';
import { friendlyDataError } from '../lib/errors';

async function readFunctionError(error, fallback) {
  if (!error) return fallback;
  try {
    const response = error.context;
    if (response && typeof response.json === 'function' && !response.bodyUsed) {
      const body = await response.json();
      if (body?.error) return body.error;
    }
    if (response && typeof response.json === 'function' && response.bodyUsed) {
      // Fall through to a generic message.
    }
  } catch {
    // Ignore malformed payloads.
  }
  return friendlyDataError(error, fallback);
}

export async function createExperienceRecord({
  id,
  title,
  imagePath,
  videoPath,
  targetPath,
  aspectRatio,
  videoFit,
  cropSettings,
}) {
  const client = requireSupabase();
  const {
    data: { user },
    error: userError,
  } = await client.auth.getUser();
  if (userError || !user) throw new Error('Your session expired. Please sign in again.');

  const { data, error } = await client
    .from('experiences')
    .insert({
      id,
      user_id: user.id,
      title: title?.trim() || 'Untitled experience',
      image_path: imagePath,
      video_path: videoPath,
      target_path: targetPath,
      aspect_ratio: aspectRatio,
      video_fit: videoFit,
      crop_settings: cropSettings ?? {},
      status: 'processing',
    })
    .select('*')
    .single();

  if (error) throw new Error(friendlyDataError(error, 'We could not save the experience.'));
  return data;
}

export async function publishExperience(id) {
  const client = requireSupabase();
  const { data, error } = await client.functions.invoke('publish-experience', {
    body: { experienceId: id },
  });
  if (error) throw new Error(await readFunctionError(error, 'We could not publish this experience.'));
  if (!data?.experience) throw new Error('The publishing service returned an unexpected response.');
  return data.experience;
}

export async function fetchPublishedExperience(id) {
  const client = requireSupabase();
  const { data, error } = await client.functions.invoke('get-experience', {
    body: { id },
  });
  if (error) throw new Error(await readFunctionError(error, 'This experience could not be found.'));
  if (!data?.experience || !data?.assets) throw new Error('This experience is not available.');
  return data;
}

export async function listMyExperiences() {
  const client = requireSupabase();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) throw new Error('Your session expired. Please sign in again.');

  const { data, error } = await client
    .from('experiences')
    .select('id,title,status,aspect_ratio,video_fit,created_at,published_at,image_path,video_path,target_path,crop_settings')
    .eq('user_id', user.id)
    .neq('status', 'archived')
    .order('created_at', { ascending: false });

  if (error) throw new Error(friendlyDataError(error, 'We could not load your experiences.'));
  return data ?? [];
}

export async function getMyExperience(id) {
  const client = requireSupabase();
  const { data, error } = await client
    .from('experiences')
    .select('*')
    .eq('id', id)
    .maybeSingle();
  if (error) throw new Error(friendlyDataError(error, 'We could not load that experience.'));
  return data;
}

export async function deleteExperience(id) {
  const client = requireSupabase();
  const { data, error } = await client.functions.invoke('delete-experience', {
    body: { id },
  });
  if (error) throw new Error(await readFunctionError(error, 'We could not delete this experience.'));
  return data;
}

export async function updateExperienceTitle(id, title) {
  const client = requireSupabase();
  const { data, error } = await client
    .from('experiences')
    .update({ title: title.trim() || 'Untitled experience' })
    .eq('id', id)
    .select('id,title')
    .single();
  if (error) throw new Error(friendlyDataError(error, 'We could not update the title.'));
  return data;
}
