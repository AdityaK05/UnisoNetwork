import { useEffect } from "react";
import { ArrowRight, Plus, Users } from "lucide-react";
import { Link } from "wouter";
import CampusDirectory from "@/components/landing/CampusDirectory";
import MainLayout from "@/components/layout/MainLayout";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/AuthContext";

const workflows = [
  {
    step: "01",
    title: "Find or start a student group",
    detail: "Browse public study, coding, design and hobby groups. Join in one click, leave with undo, or start your own.",
  },
  {
    step: "02",
    title: "Ask classmates in focused forums",
    detail: "Open a thread by topic, post replies in real time, and search past discussions with filters stored in the URL.",
  },
  {
    step: "03",
    title: "Track events, internships and links",
    detail: "Save campus events to your calendar as .ics files, follow publisher apply links, and export filtered lists to CSV.",
  },
];

function CampusIntro() {
  return (
    <section className="campus-intro relative border-b border-border bg-campus">
      <div className="campus-container py-12 md:py-20 lg:py-24">
        <h1 className="max-w-xl text-3xl font-semibold leading-[1.12] tracking-[-0.03em] md:w-1/2 lg:text-5xl">
          <span className="block text-brand">UNiSO</span> Your campus network
        </h1>
        <p className="mt-5 max-w-md text-base leading-7 text-muted-foreground md:w-1/2 lg:text-lg lg:leading-8">
          One workspace for student groups, forum discussions, campus events, internships, and shared study links.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-3 md:w-1/2">
          <Button asChild size="lg" className="h-12 px-5 text-base font-semibold">
            <Link href="/signup">Join UNiSO <ArrowRight aria-hidden="true" /></Link>
          </Button>
          <Button asChild variant="outline" size="lg" className="h-12 px-5 text-base">
            <Link href="/login">Sign in</Link>
          </Button>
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
        <section className="border-b border-border bg-campus">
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
      {!user && (
        <section className="border-t border-border bg-card/50" aria-labelledby="how-heading">
          <div className="campus-container py-12 sm:py-16">
            <h2 id="how-heading" className="text-2xl font-semibold sm:text-3xl">How it works</h2>
            <ol className="mt-8 grid gap-8 md:grid-cols-3">
              {workflows.map(({ step, title, detail }) => (
                <li key={step} className="border-t border-border pt-4">
                  <span className="font-mono text-xs font-medium text-brand tabular-nums">{step}</span>
                  <h3 className="mt-2 text-base font-semibold">{title}</h3>
                  <p className="mt-2 text-sm leading-6 text-muted-foreground">{detail}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>
      )}
    </MainLayout>
  );
}
