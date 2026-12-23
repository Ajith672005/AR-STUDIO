import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Crop,
  LoaderCircle,
  Scissors,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  TriangleAlert,
} from 'lucide-react';
import ImageUpload from '../components/ImageUpload';
import VideoUpload from '../components/VideoUpload';
import ImageCropEditor from '../components/ImageCropEditor';
import VideoCropEditor from '../components/VideoCropEditor';
import AspectRatioSelector from '../components/AspectRatioSelector';
import UploadProgress from '../components/UploadProgress';
import { ArrowDoodle, MarginNote, Spark } from '../components/Sketches';
import { useAuth } from '../hooks/useAuth';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import {
  RATIOS,
  STORAGE_BUCKETS,
  ratioLabel,
} from '../lib/constants';
import { extensionForMime } from '../lib/browser';
import { revoke, validateImageFile, validateVideoFile } from '../lib/files';
import { friendlyDataError } from '../lib/errors';
import {
  compileImageTarget,
  TargetCompileError,
} from '../services/compilerService';
import {
  createExperienceRecord,
  publishExperience,
} from '../services/experienceService';
import {
  createExperienceObjectPaths,
  uploadFile,
} from '../services/storageService';
import { requireSupabase } from '../services/supabase';

function nextPaint() {
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => resolve());
    else setTimeout(resolve, 30);
  });
}

function createExperienceId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function createErrorMessage(error) {
  if (error instanceof TargetCompileError) return error.message;
  if (error?.name === 'AbortError') return 'The upload was cancelled.';
  if (/quota|memory|allocation|array buffer/i.test(error?.message || '')) {
    return 'This browser ran out of memory while compiling. Try a smaller image or close other tabs.';
  }
  if (/failed to fetch|network|load failed/i.test(error?.message || '')) {
    return 'The connection dropped during publishing. Your files were cleaned up — try again.';
  }
  return friendlyDataError(error, error?.message || 'We could not create this experience. Please try again.');
}

export default function CreateExperience() {
  useDocumentTitle('Create an experience');
  const { user } = useAuth();
  const navigate = useNavigate();

  const [image, setImage] = useState(null);
  const [video, setVideo] = useState(null);
  const [imageError, setImageError] = useState('');
  const [videoError, setVideoError] = useState('');
  const [imageBusy, setImageBusy] = useState(false);
  const [videoBusy, setVideoBusy] = useState(false);
  const [ratio, setRatio] = useState('');
  const [title, setTitle] = useState('');
  const [cropOpen, setCropOpen] = useState(false);
  const [cropInitialRatio, setCropInitialRatio] = useState('1:1');
  const [videoCropOpen, setVideoCropOpen] = useState(false);
  const [videoFit, setVideoFit] = useState({ fit: 'cover', offsetX: 0, offsetY: 0 });
  const [reviewedKey, setReviewedKey] = useState('');
  const [progress, setProgress] = useState({ open: false, stage: 'preparing', percent: 0, error: null });
  const submittingRef = useRef(false);

  useEffect(() => () => revoke(image?.previewUrl), [image?.previewUrl]);
  useEffect(() => () => revoke(video?.previewUrl), [video?.previewUrl]);

  useEffect(() => {
    const handler = (event) => {
      if (progress.open && !progress.error && submittingRef.current) {
        event.preventDefault();
        event.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [progress.open, progress.error]);

  const finalRatio = image?.croppedRatio || image?.approvedRatio || '';
  const ratioMismatch = Boolean(finalRatio && video?.approvedRatio && finalRatio !== video.approvedRatio);
  const fitKey = `${finalRatio}|${video?.approvedRatio || ''}|${video?.file?.size || ''}`;
  const needsFitReview = ratioMismatch && reviewedKey !== fitKey;
  const imageReady = Boolean(image && finalRatio && (!image.needsCrop || image.croppedBlob));
  const videoReady = Boolean(video);
  const titleTooLong = title.trim().length > 80;
  const ready = imageReady && videoReady && !needsFitReview && !titleTooLong && !imageBusy && !videoBusy;

  const readyHint = useMemo(() => {
    if (!image && !video) return 'Add one image and one video to begin.';
    if (!image) return 'Your image is still missing.';
    if (image.needsCrop && !image.croppedBlob) return 'Crop your image into one of the four AR frames.';
    if (!video) return 'Your video is still missing.';
    if (needsFitReview) return 'Choose how the video should sit inside the image.';
    if (titleTooLong) return 'The title is a little too long.';
    return 'Your original image will become the AR scanning target.';
  }, [image, video, needsFitReview, titleTooLong]);

  const chooseImage = async (file) => {
    setImageBusy(true);
    setImageError('');
    try {
      const result = await validateImageFile(file);
      const previewUrl = URL.createObjectURL(file);
      setImage({ ...result, previewUrl, croppedBlob: null, croppedDataUrl: '', croppedRatio: '', croppedWidth: 0, croppedHeight: 0 });
      setRatio(result.approvedRatio || result.suggestedRatio);
      setReviewedKey('');
      setVideoFit({ fit: 'cover', offsetX: 0, offsetY: 0 });
      if (result.needsCrop) {
        setCropInitialRatio(result.suggestedRatio);
        setCropOpen(true);
      }
    } catch (error) {
      setImageError(error?.message || 'That image could not be used.');
    } finally {
      setImageBusy(false);
    }
  };

  const removeImage = () => {
    setImage(null);
    setRatio('');
    setImageError('');
    setCropOpen(false);
    setReviewedKey('');
  };

  const chooseVideo = async (file) => {
    setVideoBusy(true);
    setVideoError('');
    try {
      const result = await validateVideoFile(file);
      const previewUrl = URL.createObjectURL(file);
      setVideo({ ...result, previewUrl });
      setVideoFit({ fit: 'cover', offsetX: 0, offsetY: 0 });
      setReviewedKey('');
    } catch (error) {
      setVideoError(error?.message || 'That video could not be used.');
    } finally {
      setVideoBusy(false);
    }
  };

  const removeVideo = () => {
    setVideo(null);
    setVideoError('');
    setVideoCropOpen(false);
    setReviewedKey('');
  };

  const selectRatio = (nextRatio) => {
    if (!image) return;
    setCropInitialRatio(nextRatio);
    setCropOpen(true);
  };

  const applyCrop = (result) => {
    const nextRatio = result.ratio;
    const previousRatio = image?.croppedRatio || image?.approvedRatio || '';
    setImage((current) =>
      current
        ? {
            ...current,
            needsCrop: false,
            croppedBlob: result.blob,
            croppedDataUrl: result.dataUrl,
            croppedRatio: nextRatio,
            croppedWidth: result.width,
            croppedHeight: result.height,
          }
        : current,
    );
    setRatio(nextRatio);
    setCropOpen(false);
    // Re-cropping to the same frame leaves the video framing question (and the
    // chosen fit/offset) untouched. Only a new frame needs a fresh review.
    if (nextRatio !== previousRatio) {
      setVideoFit({ fit: 'cover', offsetX: 0, offsetY: 0 });
      setReviewedKey('');
    }
  };

  const applyVideoFit = (result) => {
    setVideoFit({
      fit: result.fit,
      offsetX: result.offsetX,
      offsetY: result.offsetY,
      videoWidth: result.videoWidth,
      videoHeight: result.videoHeight,
    });
    setReviewedKey(fitKey);
    setVideoCropOpen(false);
  };

  const cleanup = async (paths, rowCreated, experienceId) => {
    try {
      const client = requireSupabase();

      // A network drop can hide a successful publish. Never destroy a row that
      // actually made it — check its real status before removing anything.
      if (rowCreated) {
        const { data, error } = await client
          .from('experiences')
          .select('status')
          .eq('id', experienceId)
          .maybeSingle();
        // If the status cannot be confirmed, never destroy a row that may have
        // been published. The scheduled cleanup still removes stale drafts.
        if (error) return;
        if (data?.status === 'published') return;
        await client.from('experiences').delete().eq('id', experienceId);
      }

      if (paths) {
        await Promise.all([
          client.storage.from(STORAGE_BUCKETS.images).remove([paths.image]),
          client.storage.from(STORAGE_BUCKETS.videos).remove([paths.video]),
          client.storage.from(STORAGE_BUCKETS.targets).remove([paths.target]),
        ]);
      }
    } catch {
      // Best-effort cleanup. The scheduled cleanup function catches abandoned drafts too.
    }
  };

  const create = async () => {
    if (!ready || submittingRef.current || !user) return;
    submittingRef.current = true;
    const experienceId = createExperienceId();
    let paths = null;
    let rowCreated = false;
    let published = false;

    setProgress({ open: true, stage: 'preparing', percent: 2, error: null });

    try {
      await nextPaint();
      const finalImageBlob = image.croppedBlob || image.file;
      const imageExt = image.croppedBlob ? 'jpg' : extensionForMime(image.mime);
      const videoExt = video.mime === 'video/webm' ? 'webm' : 'mp4';
      paths = createExperienceObjectPaths({
        userId: user.id,
        experienceId,
        imageExt,
        videoExt,
      });

      setProgress((current) => ({ ...current, stage: 'analysing', percent: 5 }));
      await nextPaint();

      setProgress((current) => ({ ...current, stage: 'compiling', percent: 8 }));
      const compiled = await compileImageTarget(finalImageBlob, {
        onProgress: (value) =>
          setProgress((current) => ({
            ...current,
            stage: 'compiling',
            percent: 8 + value * 0.46,
          })),
      });

      setProgress((current) => ({ ...current, stage: 'uploading', percent: 55 }));

      await uploadFile({
        bucket: STORAGE_BUCKETS.images,
        path: paths.image,
        file: finalImageBlob,
        contentType: image.croppedBlob ? 'image/jpeg' : image.mime,
        onProgress: (value) =>
          setProgress((current) => ({
            ...current,
            stage: 'uploading',
            percent: 55 + value * 0.09,
          })),
      });

      await uploadFile({
        bucket: STORAGE_BUCKETS.videos,
        path: paths.video,
        file: video.file,
        contentType: video.mime,
        onProgress: (value) =>
          setProgress((current) => ({
            ...current,
            stage: 'uploading',
            percent: 64 + value * 0.22,
          })),
      });

      await uploadFile({
        bucket: STORAGE_BUCKETS.targets,
        path: paths.target,
        file: compiled.blob,
        contentType: 'application/octet-stream',
        onProgress: (value) =>
          setProgress((current) => ({
            ...current,
            stage: 'uploading',
            percent: 86 + value * 0.07,
          })),
      });

      setProgress((current) => ({ ...current, stage: 'saving', percent: 94 }));

      const cropSettings = {
        version: 1,
        image: {
          width: image.croppedWidth || image.width,
          height: image.croppedHeight || image.height,
          ratio: finalRatio,
          cropped: Boolean(image.croppedBlob),
        },
        video: {
          fit: videoFit.fit,
          offsetX: videoFit.offsetX,
          offsetY: videoFit.offsetY,
          width: video.width,
          height: video.height,
          ratio: video.approvedRatio,
        },
        // Flat aliases consumed directly by the AR shader.
        offsetX: videoFit.offsetX,
        offsetY: videoFit.offsetY,
        videoWidth: video.width,
        videoHeight: video.height,
        targetFeatures: compiled.quality.total,
      };

      await createExperienceRecord({
        id: experienceId,
        title,
        imagePath: paths.image,
        videoPath: paths.video,
        targetPath: paths.target,
        aspectRatio: finalRatio,
        videoFit: videoFit.fit,
        cropSettings,
      });
      rowCreated = true;

      await publishExperience(experienceId);
      published = true;

      setProgress((current) => ({ ...current, stage: 'qr', percent: 100 }));
      await new Promise((resolve) => setTimeout(resolve, 450));
      navigate(`/result/${experienceId}`, { replace: true });
    } catch (error) {
      if (!published) await cleanup(paths, rowCreated, experienceId);
      submittingRef.current = false;
      setProgress((current) => ({
        ...current,
        open: true,
        error: createErrorMessage(error),
      }));
    }
  };

  const dismissError = () => {
    setProgress({ open: false, stage: 'preparing', percent: 0, error: null });
  };

  const retry = () => {
    submittingRef.current = false;
    create();
  };

  return (
    <div className="mx-auto max-w-page px-5 pb-16 pt-10 sm:px-8 sm:pt-14">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="section-kicker">The studio desk</p>
          <h1 className="mt-4 font-display text-[clamp(2.2rem,5vw,3.6rem)] leading-[1.02] tracking-[-0.03em]">
            Create an experience.
          </h1>
          <p className="mt-3 max-w-lg text-sm leading-relaxed text-muted">
            One image, one video, kept in proportion. We compile the tracking target in your browser and hand back a link
            and a QR code.
          </p>
        </div>
        <div className="flex items-center gap-3 pb-1">
          <Spark className="h-4 w-4 text-clay" />
          <MarginNote className="text-[1.2rem]" rotate={-2}>
            two little files →
          </MarginNote>
        </div>
      </div>

      <div className="mt-8 grid items-stretch gap-4 md:grid-cols-2">
        <ImageUpload
          image={image}
          error={imageError}
          busy={imageBusy || progress.open}
          onChoose={chooseImage}
          onRemove={removeImage}
          onCrop={() => {
            if (!image) return;
            setCropInitialRatio(ratio || image.suggestedRatio || '1:1');
            setCropOpen(true);
          }}
        />
        <VideoUpload
          video={video}
          error={videoError}
          busy={videoBusy || progress.open}
          onChoose={chooseVideo}
          onRemove={removeVideo}
        />
      </div>

      <div className="mt-4 border border-line bg-paper">
        <div className="grid gap-6 p-5 sm:p-6 lg:grid-cols-[1fr_1.05fr] lg:gap-10">
          <div>
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="experience-title" className="field-label mb-0">
                Experience title <span className="normal-case tracking-normal text-muted">(optional)</span>
              </label>
              <span className={`font-mono text-[10px] ${titleTooLong ? 'text-danger' : 'text-muted'}`}>{title.length}/80</span>
            </div>
            <input
              id="experience-title"
              type="text"
              value={title}
              maxLength={120}
              onChange={(event) => setTitle(event.target.value)}
              className="input mt-2"
              placeholder="Summer window, studio 04…"
              disabled={progress.open && !progress.error}
            />
            {titleTooLong && <p className="mt-1 text-[11px] text-danger">Keep the title to 80 characters.</p>}

            <div className="mt-5">
              <AspectRatioSelector
                value={ratio}
                detected={image?.croppedRatio || image?.approvedRatio || null}
                onSelect={selectRatio}
                disabled={!image || imageBusy || (progress.open && !progress.error)}
              />
            </div>
          </div>

          <div className="flex flex-col gap-4">
            <div className="border border-line bg-[#fbf6ea] p-4">
              <div className="flex items-start gap-2.5">
                <ShieldCheck size={15} className="mt-0.5 shrink-0 text-clay" />
                <div>
                  <p className="text-xs font-medium">Your original image will become the AR scanning target.</p>
                  <p className="mt-1 text-[10px] leading-relaxed text-muted">
                    The tracking file is built from the final crop. Prints need visible detail — flat colour is hard for a
                    camera to recognise.
                  </p>
                </div>
              </div>
            </div>

            {ratioMismatch && (
              <div className="border border-[#e3c0b7] bg-[#fbefec] p-4">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle size={15} className="mt-0.5 shrink-0 text-danger" />
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-danger">
                      Your image and video have different proportions.
                      {needsFitReview ? ' Choose how the video should appear.' : ' Check how the video sits in the frame.'}
                    </p>
                    <p className="mt-1 text-[10px] leading-relaxed text-muted">
                      Image {ratioLabel(finalRatio)} · video {ratioLabel(video?.approvedRatio)}. The AR frame stays{' '}
                      {ratioLabel(finalRatio)} either way.
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <button type="button" className="btn btn-ghost px-3 py-2 text-[11px]" onClick={() => setVideoCropOpen(true)}>
                        <SlidersHorizontal size={13} /> {needsFitReview ? 'Choose video framing' : 'Change framing'}
                      </button>
                      {!needsFitReview && (
                        <span className="inline-flex items-center gap-1 text-[10px] text-success">
                          <Check size={11} /> {videoFit.fit === 'cover' ? 'Crop to fill' : 'Fit entire video'}
                          {videoFit.fit === 'cover' && ` · x ${Math.round(videoFit.offsetX * 100)} / y ${Math.round(videoFit.offsetY * 100)}`}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {ratioMismatch && !needsFitReview && (
              <div className="grid grid-cols-2 gap-2">
                <div className="border border-line bg-paper p-2">
                  <div className="relative overflow-hidden bg-[#2b2722]" style={{ aspectRatio: String((RATIOS.find((r) => r.value === finalRatio)?.width || 1) / (RATIOS.find((r) => r.value === finalRatio)?.height || 1)) }}>
                    {video && (
                      <video
                        src={video.previewUrl}
                        muted
                        loop
                        autoPlay
                        playsInline
                        className="absolute inset-0 h-full w-full object-cover"
                        style={{ objectPosition: `${50 + videoFit.offsetX * 50}% ${50 + videoFit.offsetY * 50}%` }}
                      />
                    )}
                  </div>
                  <p className="mt-1.5 text-center text-[9px] uppercase tracking-[0.1em] text-muted">Crop to fill</p>
                </div>
                <div className="border border-line bg-paper p-2">
                  <div className="relative overflow-hidden bg-[#2b2722]" style={{ aspectRatio: String((RATIOS.find((r) => r.value === finalRatio)?.width || 1) / (RATIOS.find((r) => r.value === finalRatio)?.height || 1)) }}>
                    {video && (
                      <video
                        src={video.previewUrl}
                        muted
                        loop
                        autoPlay
                        playsInline
                        className="absolute inset-0 h-full w-full object-contain"
                      />
                    )}
                  </div>
                  <p className="mt-1.5 text-center text-[9px] uppercase tracking-[0.1em] text-muted">Fit entire video</p>
                </div>
              </div>
            )}

            {video && image && (
              <button
                type="button"
                onClick={() => setVideoCropOpen(true)}
                className="flex items-center justify-between gap-3 border border-line bg-paper px-4 py-3 text-left text-[11px] text-muted transition-colors hover:border-[#b7a48c] hover:text-ink"
              >
                <span className="inline-flex items-center gap-2">
                  <Scissors size={13} className="text-clay" />
                  Video framing: <strong className="font-medium text-ink">{videoFit.fit === 'cover' ? 'crop to fill' : 'fit entire video'}</strong>
                </span>
                <span className="flex items-center gap-1">
                  Preview both <ArrowRight size={12} />
                </span>
              </button>
            )}

            <div className="mt-auto">
              <button
                id="create-experience-button"
                type="button"
                onClick={create}
                disabled={!ready || (progress.open && !progress.error)}
                className="btn btn-primary w-full py-4 text-sm"
              >
                {progress.open && !progress.error ? <LoaderCircle size={16} className="animate-spin" /> : null}
                Create my AR experience <ArrowRight size={16} />
              </button>
              <p className="mt-2 flex items-center justify-center gap-1.5 text-center text-[10px] text-muted">
                {ready ? <Sparkles size={11} className="text-clay" /> : <TriangleAlert size={11} className="text-clay" />}
                {readyHint}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-[#fbf6ea] px-5 py-3">
          <p className="text-[10px] text-muted">Approved proportions: 1:1 · 4:3 · 9:16 · 16:9</p>
          <Link to="/dashboard" className="text-[10px] text-muted underline decoration-line underline-offset-4 hover:text-ink">
            Your shelf
          </Link>
        </div>
      </div>

      <div className="mt-8 flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
        <p className="flex items-center gap-2 text-[11px] text-muted">
          <Crop size={13} className="text-clay" />
          Nothing is published until MindAR successfully compiles the target.
        </p>
        <div className="flex items-center gap-2">
          <ArrowDoodle className="h-6 w-14 text-clay/60" flip />
          <span className="hand text-lg text-muted">the camera does the rest ↗</span>
        </div>
      </div>

      <ImageCropEditor
        open={cropOpen && Boolean(image)}
        imageUrl={image?.previewUrl}
        imageWidth={image?.width || 1}
        imageHeight={image?.height || 1}
        initialRatio={cropInitialRatio}
        onCancel={() => setCropOpen(false)}
        onApply={applyCrop}
      />

      <VideoCropEditor
        open={videoCropOpen && Boolean(video) && Boolean(image)}
        videoUrl={video?.previewUrl}
        targetRatio={finalRatio || '1:1'}
        videoWidth={video?.width}
        videoHeight={video?.height}
        imageRatioLabel={video?.approvedRatio}
        initialFit={videoFit.fit}
        initialOffsetX={videoFit.offsetX}
        initialOffsetY={videoFit.offsetY}
        onCancel={() => setVideoCropOpen(false)}
        onApply={applyVideoFit}
      />

      <UploadProgress
        open={progress.open}
        currentStage={progress.stage}
        progress={progress.percent}
        error={progress.error}
        onRetry={progress.error ? retry : undefined}
        onDismiss={progress.error ? dismissError : undefined}
      />
    </div>
  );
}
