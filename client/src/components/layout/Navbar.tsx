import { lazy, Suspense } from "react";
import { CircleUser, LogIn, LogOut, Menu, Plus, UserPlus, Users } from "lucide-react";
import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/hooks/AuthContext";
import { campusLinks } from "./navigation";
import ThemeMenu from "./ThemeMenu";

const CampusSearch = lazy(() => import("./CampusSearch"));

const accountLinks = [
  { href: "/my-groups", label: "My groups", icon: Users },
  { href: "/create-group", label: "Create group", icon: Plus },
  { href: "/profile", label: "Profile", icon: CircleUser },
];

const guestLinks = [
  { href: "/login", label: "Log in", icon: LogIn },
  { href: "/signup", label: "Sign up", icon: UserPlus },
];

function NavigationMenu({ mobile = false }: { mobile?: boolean }) {
  const [location] = useLocation();
  const { user, logout } = useAuth();
  const links = !user ? guestLinks : mobile ? [...campusLinks, ...accountLinks] : accountLinks;
  const label = mobile ? "Navigation" : "Account";
  const Icon = mobile ? Menu : CircleUser;

  return (
    <DropdownMenu key={location}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="size-11" aria-label={label} title={label}>
          <Icon aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        {user && <DropdownMenuLabel className="truncate">{user.name}</DropdownMenuLabel>}
        {links.map(({ href, label, icon: LinkIcon }) => (
          <DropdownMenuItem key={href} asChild className="min-h-11 aria-[current=page]:bg-accent">
            <Link href={href} aria-current={location === href ? "page" : undefined}>
              <LinkIcon aria-hidden="true" />{label}
            </Link>
          </DropdownMenuItem>
        ))}
        {user && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => void logout()} className="min-h-11">
              <LogOut aria-hidden="true" /> Log out
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function Brand() {
  return (
    <Link href="/" aria-label="UNiSO home" className="inline-flex min-h-11 items-center gap-1.5 rounded-md text-xl font-semibold tracking-tight sm:gap-2 sm:text-2xl">
      <img src="/favicon.svg" width="32" height="32" alt="" />
      UNiSO
    </Link>
  );
}

export default function Navbar() {
  const [location] = useLocation();
  const { user, loading } = useAuth();
  return (
    <header className="sticky top-0 z-40 border-b border-border bg-card/95 text-card-foreground backdrop-blur supports-[backdrop-filter]:bg-card/85">
      <nav aria-label="Main" className="campus-container flex min-h-16 items-center justify-between gap-2 py-2">
        <Brand />
        {user && (
          <div className="hidden items-center gap-1 lg:flex">
            {campusLinks.map(({ href, label }) => (
              <Link key={href} href={href} aria-current={location === href ? "page" : undefined}
                className="rounded-md px-4 py-3 text-sm font-medium hover:bg-muted aria-[current=page]:bg-accent aria-[current=page]:text-primary">
                {label}
              </Link>
            ))}
          </div>
        )}
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          {!loading && user && (
            <Suspense fallback={<span aria-hidden="true" className="size-11" />}>
              <CampusSearch key={user.id} accountLinks={accountLinks} />
            </Suspense>
          )}
          <ThemeMenu />
          {!loading && (
            <>
              <div className={user ? "lg:hidden" : "sm:hidden"}><NavigationMenu mobile /></div>
              {user ? (
                <div className="hidden lg:block"><NavigationMenu /></div>
              ) : (
                <div className="hidden items-center gap-2 sm:flex">
                  <Button variant="ghost" asChild><Link href="/login">Log in</Link></Button>
                  <Button asChild><Link href="/signup">Sign up</Link></Button>
                </div>
              )}
            </>
          )}
        </div>
      </nav>
    </header>
  );
}