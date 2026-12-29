import { useEffect } from "react";
import { ArrowLeft } from "lucide-react";
import { Link } from "wouter";
import MainLayout from "@/components/layout/MainLayout";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  useEffect(() => {
    const previousTitle = document.title;
    document.title = "Page not found | UNiSO";
    return () => { document.title = previousTitle; };
  }, []);

  return (
    <MainLayout>
      <div className="campus-container py-20 text-center">
        <p className="text-lg font-semibold text-brand">404</p>
        <h1 className="mt-3 text-4xl font-bold">Page not found</h1>
        <Button asChild className="mt-8 h-11">
          <Link href="/"><ArrowLeft aria-hidden="true" />Back to UNiSO</Link>
        </Button>
      </div>
    </MainLayout>
  );
}
