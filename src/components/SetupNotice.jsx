import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowRight, Settings2 } from 'lucide-react';

export function SetupNotice({ compact = false }) {
  return (
    <div className={compact ? 'border border-line bg-[#fbf4e7] px-4 py-3' : 'paper-panel mx-auto max-w-2xl p-6 sm:p-8'}>
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line bg-paper">
          <Settings2 size={16} strokeWidth={1.6} />
        </span>
        <div>
          <p className="overline mb-1">Studio wiring</p>
          <h2 className={compact ? 'font-display text-xl' : 'font-display text-2xl'}>
            Connect your Supabase project
          </h2>
          <p className="mt-2 text-sm text-muted">
            AR STUDIO is a real Supabase application — no mock accounts or fake uploads. Create a{' '}
            <code className="rounded border border-line bg-paper px-1 py-0.5 text-[0.8em]">.env</code> file from{' '}
            <code className="rounded border border-line bg-paper px-1 py-0.5 text-[0.8em]">.env.example</code>, add your
            project URL and anon key, then restart the dev server.
          </p>
          {!compact && (
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <a href="https://supabase.com/dashboard" target="_blank" rel="noreferrer" className="btn btn-ghost">
                Open Supabase <ArrowRight size={14} />
              </a>
              <Link to="/" className="btn btn-quiet">
                Back to the homepage
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function ErrorPanel({ title = 'Something went sideways.', message, onRetry, retryLabel = 'Try again' }) {
  return (
    <div className="paper-panel p-6 sm:p-8">
      <div className="flex items-start gap-3">
        <AlertTriangle size={18} className="mt-1 shrink-0 text-danger" strokeWidth={1.6} />
        <div className="min-w-0">
          <h2 className="font-display text-2xl">{title}</h2>
          {message && <p className="mt-2 break-words text-sm text-muted">{message}</p>}
          {onRetry && (
            <button type="button" onClick={onRetry} className="btn btn-ghost mt-5">
              {retryLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
