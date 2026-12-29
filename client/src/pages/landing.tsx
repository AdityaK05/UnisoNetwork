import { useEffect } from "react";
import { ArrowRight, Plus, Users } from "lucide-react";
import { Link } from "wouter";
import CampusDirectory from "@/components/landing/CampusDirectory";
import MainLayout from "@/components/layout/MainLayout";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/AuthContext";

function CampusIntro() {
  return (
    <section className="hero-backdrop border-b border-border">
      <div className="campus-container grid items-center gap-10 py-12 md:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] md:gap-12 md:py-16 lg:py-20">
        <div className="drop-in max-w-xl">
          <p className="text-sm font-semibold tracking-wide text-brand">UNiSO</p>
          <h1 className="mt-3 text-balance text-3xl font-semibold leading-[1.08] tracking-[-0.03em] text-foreground sm:text-4xl lg:text-5xl">
            Your campus, in one place.
          </h1>
          <p className="mt-5 max-w-md text-base leading-7 text-muted-foreground lg:text-lg lg:leading-8">
            Find student groups, ask classmates a question, track campus events, and browse internships and study links.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Button asChild size="lg" className="h-12 px-6 text-base font-semibold">
              <Link href="/signup">Join UNiSO <ArrowRight aria-hidden="true" /></Link>
            </Button>
            <Button asChild variant="outline" size="lg" className="h-12 px-6 text-base">
              <Link href="/login">Sign in</Link>
            </Button>
          </div>
        </div>
        <div className="drop-in drop-in-delay-1 mx-auto w-full max-w-xl md:max-w-none">
          <div className="overflow-hidden rounded-xl border border-border bg-card shadow-[var(--shadow-card)]">
            <img
              src="/images/campus.webp"
              width="1200"
              height="800"
              alt="Students collaborating with laptops and campus activity icons"
              className="aspect-[3/2] w-full object-cover object-top"
            />
          </div>
        </div>
      </div>
    </section>
  );
}

export default function LandingPage() {
  const { user, loading, waking } = useAuth();

  useEffect(() => {
    document.title = "UNiSO | Your campus network";
  }, []);

  if (loading) {
    return (
      <MainLayout>
        <div role="status" className="campus-container space-y-2 py-16">
          <p>Loading UNiSO...</p>
          {waking && <p className="text-sm text-muted-foreground">Connecting to the server. Cold starts can take a few seconds.</p>}
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      {user ? (
        <section className="hero-backdrop border-b border-border">
          <div className="campus-container flex flex-wrap items-center justify-between gap-6 py-10 sm:py-14">
            <h1 className="min-w-0 break-words text-3xl font-semibold tracking-[-0.025em] sm:text-4xl">
              Welcome back{user.name && <>, <bdi>{user.name}</bdi></>}
            </h1>
            <div className="flex flex-wrap gap-3">
              <Button asChild className="h-11"><Link href="/my-groups"><Users aria-hidden="true" />My groups</Link></Button>
              <Button asChild variant="outline" className="h-11"><Link href="/create-group"><Plus aria-hidden="true" />Create group</Link></Button>
            </div>
          </div>
        </section>
      ) : <CampusIntro />}
      <CampusDirectory signedIn={Boolean(user)} />
    </MainLayout>
  );
}
