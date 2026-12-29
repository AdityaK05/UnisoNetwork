import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity, Check, ChevronDown, KeyRound, LogOut, RefreshCw, ShieldCheck, Trash2, UserRound,
} from 'lucide-react';
import { Link, useLocation } from 'wouter';
import { FormError, useSubmission } from '@/components/auth/AuthForm';
import MainLayout from '@/components/layout/MainLayout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/hooks/AuthContext';
import { apiRequest } from '@/lib/queryClient';
import TwoFactor from './Settings/TwoFactor';

interface ProfileData {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  is_verified: boolean;
  two_factor_enabled: boolean;
  created_at: string | null;
  updated_at: string | null;
}

interface ActivityEvent {
  id: number;
  action: string;
  channel: string | null;
  purpose: string | null;
  status: 'success' | 'failure' | 'blocked';
  timestamp: string;
}

const passwordHint = 'Use at least 8 characters, including an uppercase letter, a lowercase letter and a number.';

const actionLabels: Record<string, string> = {
  user_login: 'Signed in',
  user_login_fail: 'Failed sign-in attempt',
  user_register: 'Account created',
  profile_updated: 'Profile updated',
  password_change: 'Password changed',
  password_reset_request: 'Password reset requested',
  password_reset_complete: 'Password reset completed',
  user_2fa_enabled: 'Two-factor enabled',
  user_2fa_disabled: 'Two-factor disabled',
  backup_codes_generated: 'Backup codes regenerated',
  trusted_device_created: 'Trusted device added',
  trusted_device_revoked: 'Trusted device removed',
  otp_send: 'Verification code sent',
  otp_verify: 'Verification code confirmed',
  otp_verify_fail: 'Verification code failed',
  otp_locked: 'Verification temporarily locked',
  rate_limit_exceeded: 'Rate limit triggered',
  account_delete_failed: 'Account deletion attempt failed',
};

function AccountSection({
  id, title, icon: Icon, defaultOpen = false, children,
}: {
  id: string;
  title: string;
  icon: typeof UserRound;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [expanded, setExpanded] = useState(defaultOpen);
  return (
    <section className="rounded-lg border border-border bg-card" aria-labelledby={`${id}-toggle`}>
      <h2>
        <button
          id={`${id}-toggle`}
          type="button"
          aria-expanded={expanded}
          aria-controls={id}
          onClick={() => setExpanded(!expanded)}
          className="flex min-h-12 w-full items-center gap-3 rounded-md p-4 text-left text-sm font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Icon aria-hidden="true" className="size-4 shrink-0 text-primary" />
          <span>{title}</span>
          <ChevronDown aria-hidden="true" className={`ml-auto size-4 shrink-0 transition-transform duration-150 ${expanded ? 'rotate-180' : ''}`} />
        </button>
      </h2>
      <div id={id} hidden={!expanded}>
        {expanded && <div className="border-t border-border p-4 text-sm">{children}</div>}
      </div>
    </section>
  );
}

function ProfileDetailsForm({ userId }: { userId: string | number }) {
  const cache = useQueryClient();
  const { updateUser } = useAuth();
  const profileQuery = useQuery<ProfileData>({
    queryKey: ['/api/users/me', userId],
    queryFn: async () => (await apiRequest('GET', '/api/users/me')).json(),
    staleTime: 0,
  });
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [initialized, setInitialized] = useState(false);
  const [saved, setSaved] = useState('');
  const { pending, error, run } = useSubmission();

  useEffect(() => {
    if (profileQuery.data && !initialized) {
      setName(profileQuery.data.name ?? '');
      setPhone(profileQuery.data.phone ?? '');
      setInitialized(true);
    }
  }, [profileQuery.data, initialized]);

  if (profileQuery.isPending) return <p role="status" className="text-muted-foreground">Loading account details...</p>;
  if (profileQuery.isError) {
    return (
      <div className="space-y-2">
        <FormError error="Could not load account details." />
        <Button size="sm" variant="outline" onClick={() => profileQuery.refetch()}><RefreshCw aria-hidden="true" />Retry</Button>
      </div>
    );
  }

  return (
    <form
      className="space-y-4"
      aria-busy={!!pending}
      onSubmit={(event) => {
        event.preventDefault();
        setSaved('');
        void run('profile', async () => {
          const response = await apiRequest('PATCH', '/api/users/me', {
            name: name.trim(),
            phone: phone.trim() || null,
          });
          const updated: ProfileData = await response.json();
          updateUser({ name: updated.name });
          cache.setQueryData(['/api/users/me', userId], (prev: ProfileData | undefined) =>
            prev ? { ...prev, name: updated.name, phone: updated.phone, updated_at: updated.updated_at } : updated
          );
          setSaved('Account details saved.');
        });
      }}
    >
      <fieldset disabled={!!pending} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="profile-name">Full name</Label>
          <Input id="profile-name" required maxLength={100} value={name} onChange={(e) => { setName(e.target.value); setSaved(''); }} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="profile-phone">Mobile number (optional)</Label>
          <Input
            id="profile-phone"
            type="tel"
            pattern="[+]?[0-9]{7,15}"
            title="Enter 7 to 15 digits, optionally starting with +"
            placeholder="+15550101234"
            value={phone}
            onChange={(e) => { setPhone(e.target.value); setSaved(''); }}
          />
          <p className="text-xs text-muted-foreground">Used only if you enable SMS verification or two-factor codes.</p>
        </div>
        <FormError error={error} />
        {saved && <p role="status" className="font-medium text-success">{saved}</p>}
        <Button type="submit" size="sm" disabled={!!pending || !name.trim()}>
          <Check aria-hidden="true" />{pending ? 'Saving...' : 'Save details'}
        </Button>
      </fieldset>
    </form>
  );
}

function ChangePasswordForm() {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saved, setSaved] = useState('');
  const { pending, error, setError, run } = useSubmission();

  return (
    <form
      className="space-y-4"
      aria-busy={!!pending}
      onSubmit={(event) => {
        event.preventDefault();
        setSaved('');
        if (newPassword !== confirmPassword) {
          setError('New passwords do not match.');
          return;
        }
        void run('password', async () => {
          await apiRequest('POST', '/api/users/me/password', {
            currentPassword, newPassword, confirmPassword,
          });
          setCurrentPassword('');
          setNewPassword('');
          setConfirmPassword('');
          setSaved('Password updated.');
        });
      }}
    >
      <fieldset disabled={!!pending} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="current-password">Current password</Label>
          <Input id="current-password" type="password" autoComplete="current-password" required value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="new-password">New password</Label>
          <Input
            id="new-password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            pattern="(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9]).{8,}"
            title={passwordHint}
            value={newPassword}
            onChange={(e) => { setNewPassword(e.target.value); setError(''); }}
          />
          <p className="text-xs text-muted-foreground">{passwordHint}</p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="confirm-new-password">Confirm new password</Label>
          <Input
            id="confirm-new-password"
            type="password"
            autoComplete="new-password"
            required
            value={confirmPassword}
            onChange={(e) => { setConfirmPassword(e.target.value); setError(''); }}
          />
        </div>
        <FormError error={error} />
        {saved && <p role="status" className="font-medium text-success">{saved}</p>}
        <Button type="submit" size="sm" disabled={!!pending}>
          <KeyRound aria-hidden="true" />{pending ? 'Updating...' : 'Update password'}
        </Button>
      </fieldset>
    </form>
  );
}

function ActivityHistory({ userId }: { userId: string | number }) {
  const activity = useQuery<ActivityEvent[]>({
    queryKey: ['/api/users/me/activity', userId],
    queryFn: async () => (await apiRequest('GET', '/api/users/me/activity?limit=25')).json(),
    staleTime: 0,
  });

  if (activity.isPending) return <p role="status" className="text-muted-foreground">Loading recent activity...</p>;
  if (activity.isError) {
    return (
      <div className="space-y-2">
        <FormError error="Could not load account activity." />
        <Button size="sm" variant="outline" onClick={() => activity.refetch()}><RefreshCw aria-hidden="true" />Retry</Button>
      </div>
    );
  }
  if (!activity.data.length) return <p className="text-muted-foreground">No recorded security activity yet.</p>;

  return (
    <ul className="divide-y divide-border">
      {activity.data.map((event) => {
        const label = actionLabels[event.action] ?? event.action.replaceAll('_', ' ');
        const date = new Date(event.timestamp);
        const variant = event.status === 'success' ? 'secondary' : event.status === 'blocked' ? 'destructive' : 'outline';
        return (
          <li key={event.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
            <div className="min-w-0">
              <p className="font-medium">{label}</p>
              <p className="text-xs text-muted-foreground tabular-nums">
                {Number.isNaN(date.getTime()) ? '' : date.toLocaleString()}
                {event.channel ? ` · ${event.channel.toUpperCase()}` : ''}
              </p>
            </div>
            <Badge variant={variant} className="capitalize">{event.status}</Badge>
          </li>
        );
      })}
    </ul>
  );
}

function DeleteAccountDialog() {
  const [, navigate] = useLocation();
  const { logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmText, setConfirmText] = useState('');
  const { pending, error, setError, run } = useSubmission();

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!pending) { setOpen(next); setError(''); } }}>
      <DialogTrigger asChild>
        <Button variant="destructive" size="sm">
          <Trash2 aria-hidden="true" />Delete account
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md border-border bg-card text-foreground">
        <DialogHeader>
          <DialogTitle>Delete your account?</DialogTitle>
          <DialogDescription>
            This permanently deletes your login credentials, verification tokens, trusted devices, backup codes, and group memberships. Type <strong className="font-mono text-foreground">DELETE</strong> to confirm.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (confirmText !== 'DELETE') {
              setError('Type DELETE in uppercase to confirm.');
              return;
            }
            void run('delete', async () => {
              await apiRequest('DELETE', '/api/users/me', { password, confirmText });
              setOpen(false);
              await logout();
              navigate('/', { replace: true });
            });
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="delete-password">Current password</Label>
            <Input id="delete-password" type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="delete-confirm">Confirmation</Label>
            <Input id="delete-confirm" required placeholder="DELETE" className="font-mono" value={confirmText} onChange={(e) => { setConfirmText(e.target.value); setError(''); }} />
          </div>
          <FormError error={error} />
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={!!pending}>Cancel</Button>
            <Button type="submit" variant="destructive" disabled={!!pending || confirmText !== 'DELETE' || !password}>
              <Trash2 aria-hidden="true" />{pending ? 'Deleting...' : 'Permanently delete'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function Profile() {
  const { user, loading, logout } = useAuth();
  const [signingOut, setSigningOut] = useState(false);
  const joined = user?.created_at ? new Date(user.created_at) : null;

  useEffect(() => {
    document.title = 'Profile & settings | UNiSO';
  }, []);

  return (
    <MainLayout>
      <div className="mx-auto max-w-2xl space-y-5 bg-background px-4 py-10 text-foreground sm:px-6">
        <h1 className="text-2xl font-semibold sm:text-3xl">Account settings</h1>
        {loading ? <p role="status">Loading profile...</p> : !user ? (
          <Link href="/login" className="text-primary underline">Sign in to view your profile</Link>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-4 border-b border-border pb-6">
              <div aria-hidden="true" className="grid size-12 place-items-center rounded-full bg-primary text-lg font-semibold text-primary-foreground">
                {user.name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}
              </div>
              <div className="min-w-0 flex-1 basis-44 break-words">
                <h2 className="text-lg font-semibold">{user.name}</h2>
                <p className="text-sm text-muted-foreground">{user.email}</p>
                {joined && !Number.isNaN(joined.getTime()) && (
                  <p className="mt-1 text-xs text-muted-foreground tabular-nums">Member since {joined.toLocaleDateString()}</p>
                )}
              </div>
              <Button variant="outline" size="sm" disabled={signingOut} onClick={async () => {
                setSigningOut(true);
                try { await logout(); } finally { setSigningOut(false); }
              }}>
                <LogOut aria-hidden="true" />{signingOut ? 'Signing out...' : 'Sign out'}
              </Button>
            </div>

            <div className="space-y-3">
              <AccountSection id="account-details" title="Account details" icon={UserRound} defaultOpen>
                <ProfileDetailsForm key={user.id} userId={user.id} />
              </AccountSection>

              <AccountSection id="password-settings" title="Change password" icon={KeyRound}>
                <ChangePasswordForm />
              </AccountSection>

              <AccountSection id="two-factor" title="Two-factor authentication" icon={ShieldCheck}>
                <TwoFactor key={user.id} embedded />
              </AccountSection>

              <AccountSection id="activity-history" title="Recent account activity" icon={Activity}>
                <ActivityHistory key={user.id} userId={user.id} />
              </AccountSection>
            </div>

            <section className="space-y-3 border-t border-border pt-6" aria-labelledby="danger-zone-heading">
              <h2 id="danger-zone-heading" className="text-sm font-semibold text-destructive">Delete account</h2>
              <p className="text-xs leading-5 text-muted-foreground">
                Permanently remove your UNiSO account and memberships. This cannot be undone.
              </p>
              <DeleteAccountDialog />
            </section>
          </>
        )}
      </div>
    </MainLayout>
  );
}
