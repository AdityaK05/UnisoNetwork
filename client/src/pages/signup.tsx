import { useEffect, useState } from 'react';
import { Send, UserPlus } from 'lucide-react';
import { Link, Redirect } from 'wouter';
import { AuthForm, FormError, useSubmission } from '@/components/auth/AuthForm';
import OtpVerification from '@/components/auth/OtpVerification';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/hooks/AuthContext';
import authService from '@/services/auth';

export default function Signup() {
  const { login, loading, isAuthenticated } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [directSignup, setDirectSignup] = useState<boolean>(true);
  const [sent, setSent] = useState(false);
  const submission = useSubmission();
  const { pending, run, error, setError } = submission;
  const data = { name: name.trim(), email: email.trim().toLowerCase(), password, channel: 'email' as const, phone: '' };
  const mismatch = password !== confirmation;

  useEffect(() => {
    let active = true;
    authService.getChannelConfig()
      .then((config) => {
        if (active) setDirectSignup(config.directSignup);
      })
      .catch(() => {
        // Default stays directSignup=true; server still enforces verification when email is configured.
      });
    return () => { active = false; };
  }, []);

  if (isAuthenticated) return <Redirect to="/groups" replace />;
  if (sent) {
    return (
      <OtpVerification sent submission={submission} destination={data.email}
        onSend={() => authService.sendOtp(data)} onBack={() => setSent(false)}
        onVerify={async (code) => login((await authService.verifyOtpAndRegister(data, code)).user)} />
    );
  }

  return (
    <AuthForm title="Create your account">
      <form aria-busy={!!pending || loading} aria-describedby={error ? 'form-error' : undefined} onSubmit={(event) => {
        event.preventDefault();
        if (loading) return;
        if (!data.name) return setError('Enter your full name.');
        if (mismatch) return setError('The passwords do not match.');
        if (directSignup) {
          void run('register', async () => {
            const result = await authService.registerDirect({
              name: data.name,
              email: data.email,
              password: data.password,
            });
            login(result.user);
          });
          return;
        }
        void run('send', async () => {
          await authService.sendOtp(data);
          setSent(true);
        });
      }}>
        <fieldset disabled={!!pending || loading} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="name">Full name</Label>
            <Input id="name" name="name" autoComplete="name" required value={name} onChange={(event) => setName(event.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="email">Email address</Label>
            <Input id="email" name="email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="password">Password</Label>
            <Input id="password" name="password" type="password" autoComplete="new-password" required minLength={8}
              pattern="(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9]).{8,}"
              title="Use at least 8 characters, including an uppercase letter, a lowercase letter and a number."
              aria-describedby="password-hint" value={password} onChange={(event) => { setPassword(event.target.value); setError(''); }} />
            <p id="password-hint" className="text-xs text-muted-foreground">8+ characters with uppercase, lowercase, and a number</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="confirmation">Confirm password</Label>
            <Input id="confirmation" name="confirmation" type="password" autoComplete="new-password" required
              aria-invalid={!!error && mismatch} aria-describedby={error && mismatch ? 'form-error' : undefined}
              value={confirmation} onChange={(event) => { setConfirmation(event.target.value); setError(''); }} />
          </div>
          {!directSignup && (
            <p className="text-xs text-muted-foreground">
              We will send a 6-digit verification code to your email address.
            </p>
          )}
          <FormError error={error} />
          <Button type="submit" disabled={!!pending || loading} className="w-full">
            {directSignup ? <UserPlus aria-hidden="true" /> : <Send aria-hidden="true" />}
            {loading ? 'Checking session...'
              : pending === 'register' ? 'Creating account...'
              : pending === 'send' ? 'Sending...'
              : directSignup ? 'Create account' : 'Send verification code'}
          </Button>
        </fieldset>
      </form>
      <p className="text-center text-sm text-muted-foreground">
        Already registered? <Link href="/login" className="font-medium text-primary underline-offset-4 hover:underline">Sign in</Link>
      </p>
    </AuthForm>
  );
}
