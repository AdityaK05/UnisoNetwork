import { useState } from 'react';
import { KeyRound, Send } from 'lucide-react';
import { Link, Redirect } from 'wouter';
import { z } from 'zod';
import { AuthForm, FormError, useSubmission } from '@/components/auth/AuthForm';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ApiError } from '@/lib/queryClient';
import authService from '@/services/auth';

const linkStyle = 'font-medium text-primary underline-offset-4 hover:underline';
const passwordHint = 'Use at least 8 characters, including an uppercase letter, a lowercase letter and a number.';

function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const { pending, run, error, setError } = useSubmission();

  if (sent) {
    return (
      <div className="space-y-4 text-sm">
        <p role="status">If an account matches that email address, check your inbox for a password reset link.</p>
        <button type="button" className={linkStyle} onClick={() => setSent(false)}>Try another email address</button>
      </div>
    );
  }

  const invalid = !z.string().email().safeParse(email.trim()).success;
  return (
    <form aria-busy={!!pending} aria-describedby={error ? 'form-error' : undefined} onSubmit={(event) => {
      event.preventDefault();
      if (invalid) return setError('Enter a valid email address.');
      void run('send', async () => {
        await authService.forgotPassword(email.trim());
        setSent(true);
      });
    }}>
      <fieldset disabled={!!pending} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="email">Email address</Label>
          <Input id="email" name="email" type="email" autoComplete="email" required value={email}
            aria-invalid={!!error && invalid} aria-describedby={error ? 'form-error' : undefined}
            onChange={(event) => { setEmail(event.target.value); setError(''); }} />
        </div>
        <FormError error={error} />
        <Button type="submit" disabled={!!pending} className="w-full">
          <Send aria-hidden="true" />{pending ? 'Sending...' : 'Send reset link'}
        </Button>
      </fieldset>
    </form>
  );
}

function ResetPassword({ token }: { token: string }) {
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [complete, setComplete] = useState(false);
  const { pending, run, error, setError } = useSubmission();
  const mismatch = password !== confirmation;
  const newLink = <Link href="/forgot-password" replace className={linkStyle}>Request a new reset link</Link>;

  if (!/^[a-f0-9]{64}$/i.test(token)) {
    return (
      <div className="space-y-4 text-sm">
        <FormError error="This reset link is incomplete or invalid." />
        {newLink}
      </div>
    );
  }
  if (complete) return <Redirect to="/login" replace state={{ passwordReset: true }} />;

  async function reset() {
    try {
      await authService.resetPassword(token, password, confirmation);
      setComplete(true);
    } catch (reason) {
      if (reason instanceof ApiError && reason.status === 400) {
        throw new Error('This reset link may be invalid or expired. Check your password or request a new link.', { cause: reason });
      }
      throw reason;
    }
  }

  return (
    <form aria-busy={!!pending} aria-describedby={error ? 'form-error' : undefined} onSubmit={(event) => {
      event.preventDefault();
      if (mismatch) return setError('The passwords do not match.');
      void run('reset', reset);
    }}>
      <fieldset disabled={!!pending} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="password">New password</Label>
          <Input id="password" name="password" type="password" autoComplete="new-password" required minLength={8}
            pattern="(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9]).{8,}" title={passwordHint} aria-describedby="password-hint"
            value={password} onChange={(event) => { setPassword(event.target.value); setError(''); }} />
          <p id="password-hint" className="text-xs text-muted-foreground">{passwordHint}</p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="confirmPassword">Confirm new password</Label>
          <Input id="confirmPassword" name="confirmPassword" type="password" autoComplete="new-password" required
            aria-invalid={!!error && mismatch} aria-describedby={error && mismatch ? 'form-error' : undefined}
            value={confirmation} onChange={(event) => { setConfirmation(event.target.value); setError(''); }} />
        </div>
        <FormError error={error} />
        {error && !mismatch && <p className="text-sm">{newLink}</p>}
        <Button type="submit" disabled={!!pending} className="w-full">
          <KeyRound aria-hidden="true" />{pending ? 'Resetting...' : 'Reset password'}
        </Button>
      </fieldset>
    </form>
  );
}

export default function Recovery({ token }: { token?: string }) {
  return (
    <AuthForm title={token === undefined ? 'Forgot password?' : 'Reset password'}>
      {token === undefined ? <ForgotPassword /> : <ResetPassword key={token} token={token} />}
      <p className="text-center text-sm">
        <Link href="/login" replace className={linkStyle}>Back to sign in</Link>
      </p>
    </AuthForm>
  );
}