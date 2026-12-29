import { Link } from "wouter";
import { useAuth } from "@/hooks/AuthContext";
import { Brand } from "./Navbar";

export default function Footer() {
  const { user, loading } = useAuth();
  return (
    <footer className="border-t bg-card text-card-foreground">
      <div className="campus-container flex flex-wrap items-center justify-between gap-4 py-6">
        <Brand />
        {!loading && (
          <nav aria-label="Footer" className="flex flex-wrap gap-x-6 text-sm font-medium text-muted-foreground">
            {user ? (
              <>
                <Link className="py-3 hover:underline" href="/my-groups">My groups</Link>
                <Link className="py-3 hover:underline" href="/profile">Profile</Link>
              </>
            ) : (
              <>
                <Link className="py-3 hover:underline" href="/login">Log in</Link>
                <Link className="py-3 hover:underline" href="/signup">Sign up</Link>
              </>
            )}
          </nav>
        )}
      </div>
    </footer>
  );
}