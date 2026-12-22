import { AlertTriangle, Check, LoaderCircle, X } from 'lucide-react';
import { COMPILE_STAGES } from '../lib/constants';

export default function UploadProgress({
  open,
  currentStage = 'preparing',
  progress = 0,
  error = null,
  onRetry,
  onDismiss,
  title = 'Making a little magic',
}) {
  if (!open) return null;

  const currentIndex = Math.max(
    0,
    COMPILE_STAGES.findIndex((stage) => stage.key === currentStage),
  );

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-[#28231f]/55 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="progress-title"
        className="w-full max-w-md border border-line bg-paper shadow-lift"
      >
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div>
            <p className="overline">The workshop</p>
            <h2 id="progress-title" className="mt-1 font-display text-2xl leading-none">
              {error ? 'A small interruption' : title}
            </h2>
          </div>
          {error && onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              className="inline-flex h-8 w-8 items-center justify-center rounded-soft border border-line text-muted hover:text-ink"
              aria-label="Close"
            >
              <X size={15} />
            </button>
          )}
        </div>

        <div className="px-5 py-5">
          {!error && (
            <>
              <div className="h-1.5 overflow-hidden rounded-full bg-[#eee4d5]">
                <div
                  className="h-full bg-sun transition-[width] duration-300"
                  style={{ width: `${Math.min(100, Math.max(3, progress))}%` }}
                />
              </div>
              <p className="mt-2 flex justify-between font-mono text-[10px] text-muted">
                <span>{COMPILE_STAGES[currentIndex]?.label}</span>
                <span>{Math.round(progress)}%</span>
              </p>

              <ol className="mt-5 space-y-2.5">
                {COMPILE_STAGES.map((stage, index) => {
                  const done = index < currentIndex;
                  const active = index === currentIndex;
                  return (
                    <li key={stage.key} className="flex items-center gap-2.5 text-xs">
                      <span
                        className={`flex h-5 w-5 items-center justify-center rounded-full border ${
                          done
                            ? 'border-[#cddccb] bg-[#eef4ec] text-success'
                            : active
                              ? 'border-[#ded57a] bg-sun text-ink'
                              : 'border-line bg-cream text-transparent'
                        }`}
                      >
                        {done ? <Check size={11} /> : active ? <LoaderCircle size={10} className="animate-spin" /> : null}
                      </span>
                      <span className={done || active ? 'text-ink' : 'text-muted'}>{stage.label}</span>
                    </li>
                  );
                })}
              </ol>

              <p className="mt-5 border-t border-line pt-3 text-[10px] leading-relaxed text-muted">
                Compilation happens in this tab. Keep it open — the .mind target can take a moment on larger images.
              </p>
            </>
          )}

          {error && (
            <>
              <div className="error-note">
                <AlertTriangle size={15} className="mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
              <p className="mt-3 text-[10px] leading-relaxed text-muted">
                Nothing was published. Any temporary files are cleaned up automatically. You can adjust the image and try again.
              </p>
              <div className="mt-5 flex items-center justify-end gap-2">
                {onDismiss && (
                  <button type="button" className="btn btn-ghost px-4 py-2.5 text-xs" onClick={onDismiss}>
                    Back to editing
                  </button>
                )}
                {onRetry && (
                  <button type="button" className="btn btn-primary px-4 py-2.5 text-xs" onClick={onRetry}>
                    Try again
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
