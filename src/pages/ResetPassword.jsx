import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowRight, CheckCircle2, LoaderCircle } from 'lucide-react';
import AuthShell from '../components/AuthShell';
import { useAuth } from '../hooks/useAuth';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { resetPasswordSchema } from '../lib/validation';
import { friendlyAuthError } from '../lib/errors';
import { updatePassword } from '../services/authService';

export default function ResetPassword() {
  useDocumentTitle('Choose a new password');
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: '', confirmPassword: '' },
  });

  useEffect(() => {
    if (done) {
      const timer = window.setTimeout(() => navigate('/dashboard', { replace: true }), 1800);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [done, navigate]);

  const onSubmit = async (values) => {
    setBusy(true);
    setError('');
    try {
      await updatePassword(values.password);
      setDone(true);
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <AuthShell eyebrow="One moment" title="Checking your reset link…">
        <div className="flex items-center gap-2 text-sm text-muted">
          <LoaderCircle size={16} className="animate-spin" /> Opening the secure window…
        </div>
      </AuthShell>
    );
  }

  if (!user) {
    return (
      <AuthShell
        eyebrow="Link expired"
        title="This reset link has gone quiet."
        subtitle="Reset links are short-lived for safety. Request a fresh one and try again."
        footer={
          <Link to="/login" className="btn btn-ghost px-4 py-2 text-xs">
            Back to login
          </Link>
        }
      >
        <Link to="/forgot-password" className="btn btn-primary w-full py-3.5">
          Request a new link <ArrowRight size={15} />
        </Link>
      </AuthShell>
    );
  }

  if (done) {
    return (
      <AuthShell eyebrow="All set" title="Your key has a new shape.">
        <div className="text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-line bg-[#eef4ec]">
            <CheckCircle2 size={24} className="text-success" />
          </span>
          <p className="mt-4 text-sm text-muted">Password updated. Taking you to your studio…</p>
          <Link to="/dashboard" className="btn btn-primary mt-5 w-full py-3">
            Open dashboard <ArrowRight size={15} />
          </Link>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      eyebrow="New key"
      title="Choose a new password."
      subtitle={`Signed in as ${user.email}. Make it something you will remember.`}
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className="space-y-4">
          <div>
            <label htmlFor="password" className="field-label">
              New password
            </label>
            <input
              id="password"
              type="password"
              autoComplete="new-password"
              className="input"
              placeholder="At least 8 characters"
              aria-invalid={Boolean(errors.password)}
              {...register('password')}
            />
            {errors.password && <p className="mt-1 text-[11px] text-danger">{errors.password.message}</p>}
          </div>
          <div>
            <label htmlFor="confirmPassword" className="field-label">
              Confirm new password
            </label>
            <input
              id="confirmPassword"
              type="password"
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
        {error && <div className="error-note mt-4">{error}</div>}
        <button type="submit" disabled={busy} className="btn btn-primary mt-5 w-full py-3.5">
          {busy ? <LoaderCircle size={16} className="animate-spin" /> : null}
          {busy ? 'Saving…' : 'Update password'}
        </button>
      </form>
    </AuthShell>
  );
}
