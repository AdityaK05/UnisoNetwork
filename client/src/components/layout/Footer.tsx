import { Link } from "wouter";
import { useAuth } from "@/hooks/AuthContext";
import { Brand } from "./Navbar";

export default function Footer({ onOpenShortcuts }: { onOpenShortcuts?: () => void }) {
  const { user, loading } = useAuth();
  return (
    <footer className="border-t border-border bg-card text-card-foreground">
      <div className="campus-container flex flex-wrap items-center justify-between gap-4 py-6">
        <div className="flex flex-wrap items-center gap-4">
          <Brand />
          <span className="text-xs text-muted-foreground">Student groups, discussions, events and internships</span>
        </div>
        {!loading && (
          <nav aria-label="Footer" className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm font-medium text-muted-foreground">
            {user ? (
              <>
                <Link className="min-h-11 inline-flex items-center hover:text-foreground hover:underline" href="/my-groups">My groups</Link>
                <Link className="min-h-11 inline-flex items-center hover:text-foreground hover:underline" href="/profile">Profile</Link>
              </>
            ) : (
              <>
                <Link className="min-h-11 inline-flex items-center hover:text-foreground hover:underline" href="/login">Log in</Link>
                <Link className="min-h-11 inline-flex items-center hover:text-foreground hover:underline" href="/signup">Sign up</Link>
              </>
            )}
            <Link className="min-h-11 inline-flex items-center hover:text-foreground hover:underline" href="/support">Support</Link>
            <Link className="min-h-11 inline-flex items-center hover:text-foreground hover:underline" href="/privacy">Privacy</Link>
            <Link className="min-h-11 inline-flex items-center hover:text-foreground hover:underline" href="/terms">Terms</Link>
            {onOpenShortcuts && (
              <button
                type="button"
                onClick={onOpenShortcuts}
                className="min-h-11 inline-flex items-center gap-1.5 hover:text-foreground hover:underline focus-visible:outline-2"
              >
                Shortcuts <kbd className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[11px] text-foreground">?</kbd>
              </button>
            )}
          </nav>
        )}
      </div>
    </footer>
  );
}
