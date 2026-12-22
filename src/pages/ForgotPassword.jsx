import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, LoaderCircle, Mail } from 'lucide-react';
import AuthShell from '../components/AuthShell';
import { SetupNotice } from '../components/SetupNotice';
import { forgotPasswordSchema } from '../lib/validation';
import { friendlyAuthError } from '../lib/errors';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { isSupabaseConfigured } from '../services/supabase';
import { sendPasswordReset } from '../services/authService';

export default function ForgotPassword() {
  useDocumentTitle('Reset password');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sentTo, setSentTo] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });

  const onSubmit = async (values) => {
    setBusy(true);
    setError('');
    try {
      await sendPasswordReset(values.email);
      setSentTo(values.email);
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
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

  if (sentTo) {
    return (
      <AuthShell
        eyebrow="A quiet note"
        title="Check your email."
        subtitle="If that address belongs to an account, a password reset link is on its way."
        footer={
          <Link to="/login" className="btn btn-ghost px-4 py-2 text-xs">
            Back to login
          </Link>
        }
      >
        <div className="text-center">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-line bg-[#fbf4e7]">
            <Mail size={22} strokeWidth={1.4} className="text-clay" />
          </span>
          <p className="mt-4 text-sm text-muted">Reset link sent to</p>
          <p className="mt-1 break-all font-medium">{sentTo}</p>
          <p className="tip-note mt-5 text-left text-xs">
            The link is time-limited. If it expires, come back here and send a fresh one. Check spam if it hides.
          </p>
          <p className="mt-4 flex items-center justify-center gap-1.5 text-xs text-success">
            <CheckCircle2 size={13} /> No password is ever shown to us.
          </p>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      eyebrow="Lost key"
      title="Find your way back."
      subtitle="Enter the email on your account and we will send a secure reset link."
      footer={
        <Link to="/login" className="btn btn-ghost px-4 py-2 text-xs">
          Back to login
        </Link>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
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
        {error && <div className="error-note mt-4">{error}</div>}
        <button type="submit" disabled={busy} className="btn btn-primary mt-5 w-full py-3.5">
          {busy ? <LoaderCircle size={16} className="animate-spin" /> : null}
          {busy ? 'Sending…' : 'Send reset link'}
        </button>
      </form>
      <p className="mt-4 text-center text-[10px] text-muted">
        For privacy, we show the same confirmation whether or not an account exists.
      </p>
    </AuthShell>
  );
}
