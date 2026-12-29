import { useRef, useState, type ReactNode } from 'react';
import { Mail, Smartphone } from 'lucide-react';
import { Link } from 'wouter';
import ThemeMenu from '@/components/layout/ThemeMenu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { Channel } from '@/services/auth';

export function useSubmission() {
  const inFlight = useRef(false);
  const [pending, setPending] = useState('');
  const [error, setError] = useState('');

  async function run(action: string, submit: () => Promise<void>) {
    if (inFlight.current) return false;
    inFlight.current = true;
    setPending(action);
    setError('');
    try {
      await submit();
      return true;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Something went wrong. Please try again.');
      return false;
    } finally {
      inFlight.current = false;
      setPending('');
    }
  }

  return { run, pending, error, setError };
}

export function AuthForm({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="hero-backdrop flex min-h-dvh flex-col text-foreground">
      <header className="campus-container flex min-h-16 items-center justify-between py-2">
        <Link href="/" className="inline-flex min-h-11 items-center gap-2 rounded-md text-xl font-semibold tracking-tight focus-visible:ring-2 focus-visible:ring-ring">
          <img src="/favicon.svg" width="32" height="32" alt="" />
          UNiSO
        </Link>
        <ThemeMenu />
      </header>
      <main className="flex flex-1 items-center justify-center px-4 py-8">
        <div className="drop-in w-full max-w-sm space-y-5">
          <section aria-labelledby="auth-title" className="space-y-5 rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-md)] sm:p-6">
            <h1 id="auth-title" className="text-xl font-semibold tracking-[-0.02em]">{title}</h1>
            {children}
          </section>
          <p className="text-center text-xs text-muted-foreground">
            <Link href="/privacy" className="hover:underline">Privacy</Link>
            <span aria-hidden="true" className="mx-2">&middot;</span>
            <Link href="/terms" className="hover:underline">Terms</Link>
            <span aria-hidden="true" className="mx-2">&middot;</span>
            <Link href="/support" className="hover:underline">Support</Link>
          </p>
        </div>
      </main>
    </div>
  );
}

export function FormError({ error }: { error: string }) {
  return error ? <p id="form-error" role="alert" className="break-words text-sm font-medium text-destructive">{error}</p> : null;
}

interface ChannelFieldsProps {
  channel: Channel;
  phone: string;
  onChannel: (channel: Channel) => void;
  onPhone: (phone: string) => void;
}

export function ChannelFields({ channel, phone, onChannel, onPhone }: ChannelFieldsProps) {
  return (
    <fieldset className="space-y-3">
      <legend className="text-sm font-medium">Send codes by</legend>
      <div className="grid grid-cols-2 gap-2">
        {(['email', 'sms'] as const).map((method) => {
          const Icon = method === 'email' ? Mail : Smartphone;
          return (
            <label key={method} className="flex cursor-pointer items-center justify-center gap-2 rounded-md border border-border px-2 py-2 text-sm has-[:checked]:border-primary has-[:checked]:bg-primary/5 focus-within:ring-2 focus-within:ring-ring">
              <input type="radio" name="channel" value={method} checked={channel === method}
                onChange={() => onChannel(method)} className="accent-primary" />
              <Icon aria-hidden="true" className="size-4" />{method === 'email' ? 'Email' : 'SMS'}
            </label>
          );
        })}
      </div>
      {channel === 'sms' && (
        <div className="space-y-1.5">
          <Label htmlFor="phone">Mobile number with country code</Label>
          <Input id="phone" name="phone" type="tel" autoComplete="tel" required pattern="[+]?[0-9]{7,15}"
            title="Enter 7 to 15 digits, optionally starting with +" value={phone} onChange={(event) => onPhone(event.target.value)} />
        </div>
      )}
    </fieldset>
  );
}