import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Spark } from '../components/Sketches';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

export default function NotFound() {
  useDocumentTitle('Page not found');

  return (
    <div className="mx-auto flex min-h-[60vh] max-w-lg flex-col items-center justify-center px-5 py-20 text-center">
      <Spark className="h-7 w-7 text-clay" />
      <p className="mt-6 font-mono text-[11px] uppercase tracking-[0.2em] text-muted">404 · a loose page</p>
      <h1 className="mt-3 font-display text-4xl leading-tight">This page slipped behind the shelf.</h1>
      <p className="mt-3 text-sm text-muted">
        The address may be wrong, or the experience may have been taken down. The homepage is still here.
      </p>
      <Link to="/" className="btn btn-primary mt-6 px-5 py-3 text-xs">
        <ArrowLeft size={14} /> Back to AR STUDIO
      </Link>
    </div>
  );
}
