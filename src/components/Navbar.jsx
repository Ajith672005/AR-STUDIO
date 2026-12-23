import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { ArrowUpRight, LogOut, Menu, X } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

function Wordmark() {
  return (
    <Link to="/" className="group inline-flex items-baseline gap-1.5" aria-label="AR STUDIO home">
      <span className="text-[17px] font-semibold tracking-[-0.03em] text-ink">AR STUDIO</span>
      <span className="h-1.5 w-1.5 translate-y-[-1px] rounded-full bg-clay transition-transform group-hover:scale-125" aria-hidden="true" />
    </Link>
  );
}

export default function Navbar() {
  const { user, logout, isConfigured } = useAuth();
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const menuRef = useRef(null);

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  const handleLogout = async () => {
    setSigningOut(true);
    try {
      await logout();
      setOpen(false);
      navigate('/', { replace: true });
    } catch {
      // The auth listener will clean up local state; stay on the page.
    } finally {
      setSigningOut(false);
    }
  };

  const initial = user?.email?.[0]?.toUpperCase() || 'A';

  return (
    <header className="relative z-30 border-b border-[#cfc2b0] bg-cream/80">
      <div className="mx-auto flex h-[64px] max-w-page items-center justify-between gap-4 px-5 sm:px-8">
        <div className="flex items-center gap-5">
          <Wordmark />
          <span className="hidden h-4 w-px bg-line sm:block" aria-hidden="true" />
          <span className="hidden text-[9px] font-medium uppercase tracking-[0.2em] text-muted lg:block">
            A little magic, made by you.
          </span>
        </div>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Main navigation">
          <NavLink to="/#how" className="btn btn-quiet px-3 py-2 text-[13px]">
            How it works
          </NavLink>
          {user ? (
            <>
              <NavLink to="/create" className="btn btn-quiet px-3 py-2 text-[13px]">
                Studio
              </NavLink>
              <NavLink to="/dashboard" className="btn btn-quiet px-3 py-2 text-[13px]">
                Dashboard
              </NavLink>
              <span className="mx-2 h-4 w-px bg-line" aria-hidden="true" />
              <span
                className="flex h-8 w-8 items-center justify-center rounded-full border border-line bg-paper text-[11px] font-semibold text-muted"
                title={user.email}
              >
                {initial}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                disabled={signingOut}
                className="btn btn-quiet px-2 py-2 text-[13px]"
                aria-label="Log out"
                title="Log out"
              >
                <LogOut size={15} strokeWidth={1.6} />
              </button>
            </>
          ) : (
            <>
              {isConfigured && (
                <Link to="/login" className="btn btn-quiet px-3 py-2 text-[13px]">
                  Log in
                </Link>
              )}
              <Link to="/register" className="btn btn-primary px-4 py-2.5 text-[12px]">
                Create account <ArrowUpRight size={14} />
              </Link>
            </>
          )}
        </nav>

        <button
          type="button"
          className="inline-flex h-10 w-10 items-center justify-center rounded-soft border border-line bg-paper md:hidden"
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
          aria-controls="mobile-menu"
          onClick={() => setOpen((value) => !value)}
        >
          {open ? <X size={18} /> : <Menu size={18} />}
        </button>
      </div>

      {open && (
        <div
          id="mobile-menu"
          ref={menuRef}
          className="absolute inset-x-0 top-full border-b border-line bg-paper px-5 py-4 shadow-[0_18px_30px_-30px_rgba(40,35,31,.6)] md:hidden"
        >
          <nav className="flex flex-col" aria-label="Mobile navigation">
            <Link to="/#how" className="border-b border-line py-3 text-sm" onClick={() => setOpen(false)}>
              How it works
            </Link>
            {user ? (
              <>
                <Link to="/create" className="border-b border-line py-3 text-sm" onClick={() => setOpen(false)}>
                  Studio
                </Link>
                <Link to="/dashboard" className="border-b border-line py-3 text-sm" onClick={() => setOpen(false)}>
                  Dashboard
                </Link>
                <div className="flex items-center justify-between py-3">
                  <span className="flex min-w-0 items-center gap-2 text-sm text-muted">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line bg-cream text-[11px] font-semibold">
                      {initial}
                    </span>
                    <span className="truncate">{user.email}</span>
                  </span>
                  <button
                    type="button"
                    onClick={handleLogout}
                    disabled={signingOut}
                    className="btn btn-ghost px-3 py-2 text-xs"
                  >
                    Log out
                  </button>
                </div>
              </>
            ) : (
              <>
                {isConfigured && (
                  <Link to="/login" className="border-b border-line py-3 text-sm" onClick={() => setOpen(false)}>
                    Log in
                  </Link>
                )}
                <Link
                  to="/register"
                  className="mt-4 inline-flex items-center justify-center gap-2 rounded-soft border border-[#ddd45f] bg-sun px-4 py-3 text-sm font-medium"
                  onClick={() => setOpen(false)}
                >
                  Create account <ArrowUpRight size={15} />
                </Link>
              </>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
