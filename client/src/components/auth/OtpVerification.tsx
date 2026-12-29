import { useEffect, useState } from 'react';
import { ArrowLeft, KeyRound, RefreshCw, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { AuthForm, FormError, type useSubmission } from './AuthForm';

interface VerificationProps {
  destination: string;
  sent: boolean;
  submission: ReturnType<typeof useSubmission>;
  onSend: () => Promise<void>;
  onVerify: (code: string, trustDevice: boolean) => Promise<void>;
  onBackup?: (code: string) => Promise<void>;
  onBack: () => void;
}

export default function OtpVerification({ destination, sent, submission, onSend, onVerify, onBackup, onBack }: VerificationProps) {
  const [code, setCode] = useState('');
  const [backup, setBackup] = useState(false);
  const [trustDevice, setTrustDevice] = useState(false);
  const [seconds, setSeconds] = useState(sent ? 60 : 0);
  const [resent, setResent] = useState(false);
  const { pending, error, setError, run } = submission;
  const length = backup ? 8 : 6;

  useEffect(() => {
    if (!seconds) return;
    const timer = window.setTimeout(() => setSeconds(seconds - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [seconds]);

  async function resend() {
    if (seconds || !(await run('send', onSend))) return;
    setSeconds(60);
    setCode('');
    setResent(true);
  }

  return (
    <AuthForm title={backup ? 'Use a backup code' : onBackup ? 'Two-factor authentication' : 'Verify your account'}>
      <p role="status" className="break-words text-sm text-muted-foreground">
        {backup ? 'Enter one of your unused backup codes.' : sent
          ? `We sent ${resent ? 'a new' : 'a'} six-digit code to ${destination}.`
          : `Request a verification code for ${destination}.`}
      </p>
      <form aria-busy={!!pending} aria-describedby={error ? 'form-error' : undefined} onSubmit={(event) => {
        event.preventDefault();
        if (code.length !== length) return;
        void run('verify', () => backup && onBackup ? onBackup(code) : onVerify(code, trustDevice));
      }}>
        <fieldset disabled={!!pending} className="space-y-4">
          {(sent || backup) && (
            <div className="space-y-1.5">
              <Label htmlFor="code">{backup ? 'Backup code' : 'Verification code'}</Label>
              <Input key={String(backup)} id="code" name="code" autoFocus required autoComplete="one-time-code"
                inputMode={backup ? 'text' : 'numeric'} minLength={length} maxLength={length}
                aria-describedby={error ? 'form-error' : undefined} aria-invalid={!!error}
                className="text-center font-mono text-lg" value={code} onChange={(event) => {
                  const value = event.target.value.toUpperCase();
                  setCode(backup ? value.replace(/[^A-Z0-9]/g, '') : value.replace(/\D/g, ''));
                  setError('');
                }} />
            </div>
          )}
          {sent && onBackup && !backup && (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={trustDevice} onChange={(event) => setTrustDevice(event.target.checked)} className="size-4 accent-primary" />
              Trust this device for 30 days
            </label>
          )}
          <FormError error={error} />
          {(sent || backup) && (
            <Button type="submit" className="w-full" disabled={!!pending || code.length !== length}>
              <ShieldCheck aria-hidden="true" />{pending === 'verify' ? 'Verifying...' : onBackup ? 'Verify and sign in' : 'Create account'}
            </Button>
          )}
          {!backup && (
            <Button type="button" variant={sent ? 'outline' : 'default'} className="w-full" onClick={resend} disabled={!!pending || seconds > 0}>
              <RefreshCw aria-hidden="true" />{pending === 'send' ? 'Sending...' : seconds ? `Resend in ${seconds}s` : sent ? 'Resend code' : 'Send code'}
            </Button>
          )}
          {onBackup && (
            <Button type="button" variant="link" className="w-full" onClick={() => {
              setBackup(!backup);
              setCode('');
              setError('');
            }}>
              <KeyRound aria-hidden="true" />{backup ? 'Use a verification code' : 'Use a backup code'}
            </Button>
          )}
          <Button type="button" variant="ghost" className="w-full" onClick={() => { setError(''); onBack(); }}>
            <ArrowLeft aria-hidden="true" />{onBackup ? 'Back to sign in' : 'Edit account details'}
          </Button>
        </fieldset>
      </form>
    </AuthForm>
  );
}
