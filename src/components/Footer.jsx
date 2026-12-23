import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { Spark } from './Sketches';
import { useAuth } from '../hooks/useAuth';

export default function Footer() {
  const { user } = useAuth();

  return (
    <footer className="mt-24 border-t border-line">
      <div className="mx-auto max-w-page px-5 py-10 sm:px-8">
        <div className="flex flex-col gap-8 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex items-baseline gap-2">
              <span className="text-[15px] font-semibold tracking-[-0.03em]">AR STUDIO</span>
              <Spark className="h-3.5 w-3.5 text-clay" />
            </div>
            <p className="mt-2 max-w-xs text-xs leading-relaxed text-muted">
              A small studio for pictures that refuse to sit still. Made for print, paper and the walls you already love.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-x-10 gap-y-2 text-xs sm:grid-cols-2">
            <Link to="/#how" className="text-muted hover:text-ink">
              How it works
            </Link>
            <Link to="/create" className="text-muted hover:text-ink">
              Make an experience
            </Link>
            <Link to="/dashboard" className="text-muted hover:text-ink">
              Your dashboard
            </Link>
            {!user && (
              <Link to="/login" className="text-muted hover:text-ink">
                Log in
              </Link>
            )}
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-2 border-t border-line pt-5 text-[11px] text-muted sm:flex-row sm:items-center sm:justify-between">
          <p>Made with curiosity · AR STUDIO</p>
          <p className="flex items-center gap-1.5">
            Viewing on a TV? Open the link and scan the QR with your phone <ArrowUpRight size={12} />
          </p>
        </div>
      </div>
    </footer>
  );
}
