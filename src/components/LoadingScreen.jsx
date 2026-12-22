import { LoaderCircle } from 'lucide-react';

export function LoadingScreen({ label = 'Opening the studio…' }) {
  return (
    <div className="flex min-h-[50vh] items-center justify-center px-6 py-20">
      <div className="text-center">
        <LoaderCircle size={22} strokeWidth={1.5} className="mx-auto animate-spin text-clay" />
        <p className="mt-3 font-hand text-2xl text-muted">{label}</p>
      </div>
    </div>
  );
}

export function InlineLoader({ label = 'Working…' }) {
  return (
    <span className="inline-flex items-center gap-2 text-sm text-muted">
      <LoaderCircle size={14} className="animate-spin" />
      {label}
    </span>
  );
}
