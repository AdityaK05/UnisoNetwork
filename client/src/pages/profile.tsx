import { useState } from 'react';
import { ChevronDown, LogOut, ShieldCheck } from 'lucide-react';
import { Link } from 'wouter';
import MainLayout from '@/components/layout/MainLayout';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/AuthContext';
import TwoFactor from './Settings/TwoFactor';

export default function Profile() {
  const { user, loading, logout } = useAuth();
  const [expanded, setExpanded] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const joined = user?.created_at ? new Date(user.created_at) : null;

  return (
    <MainLayout>
      <div className="mx-auto max-w-xl space-y-6 bg-background px-4 py-10 text-foreground">
        <h1 className="text-2xl font-semibold">Profile</h1>
        {loading ? <p role="status">Loading profile...</p> : !user ? (
          <Link href="/login" className="text-primary underline">Sign in to view your profile</Link>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-4">
              <div aria-hidden="true" className="grid size-12 place-items-center rounded-full bg-primary text-lg font-semibold text-primary-foreground">
                {user.name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}
              </div>
              <div className="min-w-0 flex-1 basis-44 break-words">
                <h2 className="text-lg font-semibold">{user.name}</h2>
                <p className="text-sm text-muted-foreground">{user.email}</p>
                {joined && !Number.isNaN(joined.getTime()) && (
                  <p className="mt-1 text-xs text-muted-foreground">Member since {joined.toLocaleDateString()}</p>
                )}
              </div>
              <Button variant="outline" size="sm" disabled={signingOut} onClick={async () => {
                setSigningOut(true);
                try { await logout(); } finally { setSigningOut(false); }
              }}>
                <LogOut aria-hidden="true" />{signingOut ? 'Signing out...' : 'Sign out'}
              </Button>
            </div>
            <section className="rounded-lg border border-border bg-card" aria-labelledby="security-toggle">
              <h2>
                <button id="security-toggle" type="button" aria-expanded={expanded} aria-controls="two-factor"
                  onClick={() => setExpanded(!expanded)}
                  className="flex w-full items-center gap-3 rounded-md p-4 text-left font-medium hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
                  <ShieldCheck aria-hidden="true" className="size-5 shrink-0 text-primary" />
                  Two-factor authentication
                  <ChevronDown aria-hidden="true" className={`ml-auto size-4 shrink-0 ${expanded ? 'rotate-180' : ''}`} />
                </button>
              </h2>
              <div id="two-factor" hidden={!expanded}>
                {expanded && <TwoFactor key={user.id} />}
              </div>
            </section>
          </>
        )}
      </div>
    </MainLayout>
  );
}
