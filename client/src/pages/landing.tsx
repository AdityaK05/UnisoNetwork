import { useEffect } from "react";
import { ArrowRight, Plus, Users } from "lucide-react";
import { Link } from "wouter";
import CampusDirectory from "@/components/landing/CampusDirectory";
import MainLayout from "@/components/layout/MainLayout";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/AuthContext";

function CampusIntro() {
  return (
    <section className="campus-intro relative bg-campus">
      <div className="campus-container py-10 md:py-16 lg:py-24">
        <h1 className="text-3xl font-semibold leading-tight md:w-1/2 lg:text-5xl">
          <span className="block text-brand">UNiSO</span> Your campus network
        </h1>
        <p className="mt-5 max-w-md text-base leading-7 text-muted-foreground md:w-1/2 lg:text-xl lg:leading-8">
          Find a student group, ask classmates a question or discover your next internship.
        </p>
        <div className="mt-8 flex flex-wrap gap-3 md:w-1/2">
          <Button asChild size="lg" className="h-12 px-5 text-base font-semibold">
            <Link href="/signup">Join UNiSO <ArrowRight aria-hidden="true" /></Link>
          </Button>
        </div>
      </div>
    </section>
  );
}

export default function LandingPage() {
  const { user, loading } = useAuth();

  useEffect(() => {
    document.title = "UNiSO | Your campus network";
  }, []);

  if (loading) {
    return <MainLayout><p role="status" className="campus-container py-16">Loading UNiSO...</p></MainLayout>;
  }

  return (
    <MainLayout>
      {user ? (
        <section className="bg-campus">
          <div className="campus-container flex flex-wrap items-center justify-between gap-6 py-10 sm:py-16">
            <h1 className="min-w-0 break-words text-3xl font-bold sm:text-4xl">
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
