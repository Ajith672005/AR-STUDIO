import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, LoaderCircle } from 'lucide-react';
import AuthShell from '../components/AuthShell';
import { SetupNotice } from '../components/SetupNotice';
import { loginSchema } from '../lib/validation';
import { friendlyAuthError } from '../lib/errors';
import { useAuth } from '../hooks/useAuth';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { isSupabaseConfigured } from '../services/supabase';
import { consumePostAuthPath, signInWithPassword } from '../services/authService';

export default function Login() {
  useDocumentTitle('Log in');
  const { user, loading } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');

  const redirectTo = useMemo(() => {
    if (typeof location.state?.from === 'string' && location.state.from.startsWith('/')) {
      return location.state.from;
    }
    return consumePostAuthPath('/dashboard');
  }, [location.state]);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: typeof location.state?.email === 'string' ? location.state.email : '',
      password: '',
    },
  });

  useEffect(() => {
    if (!loading && user) navigate(redirectTo, { replace: true });
  }, [user, loading, navigate, redirectTo]);

  const onSubmit = async (values) => {
    setBusy(true);
    setFormError('');
    try {
      await signInWithPassword(values);
      navigate(redirectTo, { replace: true });
    } catch (error) {
      if (error?.code === 'config') {
        setFormError(error.message);
      } else {
        setFormError(friendlyAuthError(error));
      }
      setBusy(false);
    }
  };

  if (!isSupabaseConfigured) {
    return (
      <div className="px-5 py-16 sm:px-8">
        <SetupNotice />
      </div>
    );
  }

  return (
    <AuthShell
      eyebrow="Welcome back"
      title="Open your studio."
      subtitle="Your pictures have been waiting. Sign in and pick up where you left off."
      footer={
        <>
          <span>New here?</span>
          <Link to="/register" className="btn btn-ghost px-4 py-2 text-xs">
            Create an account
          </Link>
        </>
      }
    >
      {location.state?.message && (
        <div className="tip-note mb-5 text-xs">{location.state.message}</div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className="space-y-4">
          <div>
            <label htmlFor="email" className="field-label">
              Email
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              className="input"
              placeholder="you@example.com"
              aria-invalid={Boolean(errors.email)}
              {...register('email')}
            />
            {errors.email && <p className="mt-1 text-[11px] text-danger">{errors.email.message}</p>}
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="password" className="field-label">
                Password
              </label>
              <Link
                to="/forgot-password"
                className="mb-1.5 text-[10px] text-muted underline decoration-line underline-offset-4 hover:text-ink"
              >
                Forgot password?
              </Link>
            </div>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                className="input pr-11"
                placeholder="Your password"
                aria-invalid={Boolean(errors.password)}
                {...register('password')}
              />
              <button
                type="button"
                onClick={() => setShowPassword((value) => !value)}
                className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-muted hover:text-ink"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                tabIndex={-1}
              >
                {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
            {errors.password && <p className="mt-1 text-[11px] text-danger">{errors.password.message}</p>}
          </div>
        </div>

        {formError && (
          <div role="alert" className="error-note mt-4">
            {formError}
          </div>
        )}

        <button type="submit" disabled={busy} className="btn btn-primary mt-5 w-full py-3.5">
          {busy ? <LoaderCircle size={16} className="animate-spin" /> : null}
          {busy ? 'Opening the door…' : 'Log in'}
        </button>
      </form>

      <p className="mt-4 text-center text-[10px] leading-relaxed text-muted">
        Secure sign-in through Supabase. Your password never touches our code.
      </p>
    </AuthShell>
  );
}
