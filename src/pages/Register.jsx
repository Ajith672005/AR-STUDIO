import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Eye, EyeOff, LoaderCircle, Mail } from 'lucide-react';
import AuthShell from '../components/AuthShell';
import { SetupNotice } from '../components/SetupNotice';
import { registerSchema } from '../lib/validation';
import { friendlyAuthError } from '../lib/errors';
import { useAuth } from '../hooks/useAuth';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { isSupabaseConfigured } from '../services/supabase';
import {
  consumePostAuthPath,
  resendConfirmation,
  signUpWithPassword,
} from '../services/authService';

export default function Register() {
  useDocumentTitle('Create account');
  const { user, loading } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');
  const [pendingEmail, setPendingEmail] = useState('');
  const [existingEmail, setExistingEmail] = useState('');
  const [resendState, setResendState] = useState('idle');

  const redirectTo = useMemo(() => {
    if (typeof location.state?.from === 'string' && location.state.from.startsWith('/')) {
      return location.state.from;
    }
    return consumePostAuthPath('/dashboard');
  }, [location.state]);

  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: { email: '', password: '', confirmPassword: '' },
  });

  useEffect(() => {
    if (!loading && user) navigate(redirectTo, { replace: true });
  }, [user, loading, navigate, redirectTo]);

  const onSubmit = async (values) => {
    setBusy(true);
    setFormError('');
    try {
      const result = await signUpWithPassword(values);
      if (result.session) {
        navigate(redirectTo, { replace: true });
        return;
      }
      setPendingEmail(values.email);
    } catch (error) {
      if (error?.code === 'account_exists') {
        setExistingEmail(values.email);
        setBusy(false);
        return;
      }
      setFormError(friendlyAuthError(error));
      setBusy(false);
    }
  };

  const resend = async () => {
    setResendState('sending');
    try {
      await resendConfirmation(pendingEmail || getValues('email'));
      setResendState('sent');
    } catch (error) {
      setResendState('error');
      setFormError(friendlyAuthError(error));
    }
  };

  if (!isSupabaseConfigured) {
    return (
      <div className="px-5 py-16 sm:px-8">
        <SetupNotice />
      </div>
    );
  }

  if (existingEmail) {
    return (
      <AuthShell
        eyebrow="Already a member"
        title="You already have an account."
        subtitle="That email is already registered with AR STUDIO. Continue to login to open your studio."
        footer={
          <>
            <span>Need a different account?</span>
            <Link to="/register" className="btn btn-ghost px-4 py-2 text-xs">
              Start over
            </Link>
          </>
        }
      >
        <div className="text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-line bg-[#fbf4e7]">
            <Mail size={22} strokeWidth={1.4} className="text-clay" />
          </span>
          <p className="mt-4 text-sm text-muted">An account already exists for</p>
          <p className="mt-1 break-all font-medium">{existingEmail}</p>
          <div className="mt-5 flex flex-col gap-2">
            <Link
              to="/login"
              state={{
                email: existingEmail,
                message: 'This email is already registered. Log in to continue.',
              }}
              className="btn btn-primary w-full py-2.5 text-xs"
            >
              Continue to login
            </Link>
            <button
              type="button"
              onClick={() => setExistingEmail('')}
              className="btn btn-quiet w-full py-2.5 text-xs"
            >
              Use a different email
            </button>
          </div>
        </div>
      </AuthShell>
    );
  }

  if (pendingEmail) {
    return (
      <AuthShell
        eyebrow="One small step"
        title="Check your inbox."
        subtitle="Email confirmation is switched on for this studio. Open the message we just sent to finish creating your account."
        footer={
          <>
            <span>Already confirmed?</span>
            <Link to="/login" className="btn btn-ghost px-4 py-2 text-xs">
              Log in
            </Link>
          </>
        }
      >
        <div className="text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-line bg-[#fbf4e7]">
            <Mail size={22} strokeWidth={1.4} className="text-clay" />
          </span>
          <p className="mt-4 text-sm text-muted">We sent a confirmation link to</p>
          <p className="mt-1 break-all font-medium">{pendingEmail}</p>
          <div className="tip-note mt-5 text-left text-xs">
            The link brings you back here automatically. If it does not arrive in a minute, check your spam folder.
          </div>
          {formError && <div className="error-note mt-4 text-left">{formError}</div>}
          <div className="mt-5 flex flex-col gap-2">
            <button
              type="button"
              onClick={resend}
              disabled={resendState === 'sending' || resendState === 'sent'}
              className="btn btn-ghost w-full py-2.5 text-xs"
            >
              {resendState === 'sending' ? <LoaderCircle size={14} className="animate-spin" /> : null}
              {resendState === 'sent' ? 'Confirmation email sent' : 'Resend confirmation email'}
            </button>
            <Link to="/login" className="btn btn-quiet w-full py-2.5 text-xs">
              Back to login
            </Link>
          </div>
          {resendState === 'sent' && (
            <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-success">
              <CheckCircle2 size={13} /> Sent. Give it a moment.
            </p>
          )}
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      eyebrow="A new key"
      title="Make a little magic."
      subtitle="Create an account, then turn your first picture into something that moves."
      footer={
        <>
          <span>Already have a key?</span>
          <Link to="/login" className="btn btn-ghost px-4 py-2 text-xs">
            Log in
          </Link>
        </>
      }
    >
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
            <label htmlFor="password" className="field-label">
              Password
            </label>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                className="input pr-11"
                placeholder="At least 8 characters"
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
            <p className="mt-1 text-[10px] text-muted">At least 8 characters, with a letter and a number.</p>
          </div>

          <div>
            <label htmlFor="confirmPassword" className="field-label">
              Confirm password
            </label>
            <input
              id="confirmPassword"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              className="input"
              placeholder="One more time"
              aria-invalid={Boolean(errors.confirmPassword)}
              {...register('confirmPassword')}
            />
            {errors.confirmPassword && (
              <p className="mt-1 text-[11px] text-danger">{errors.confirmPassword.message}</p>
            )}
          </div>
        </div>

        {formError && (
          <div role="alert" className="error-note mt-4">
            {formError}
          </div>
        )}

        <button type="submit" disabled={busy} className="btn btn-primary mt-5 w-full py-3.5">
          {busy ? <LoaderCircle size={16} className="animate-spin" /> : null}
          {busy ? 'Making your key…' : 'Create account'}
        </button>
      </form>

      <p className="mt-4 text-center text-[10px] leading-relaxed text-muted">
        We use Supabase Auth. No passwords are stored by AR STUDIO itself.
      </p>
    </AuthShell>
  );
}
