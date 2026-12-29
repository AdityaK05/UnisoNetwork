import { useEffect } from "react";
import { Link } from "wouter";
import MainLayout from "@/components/layout/MainLayout";

const sections = [
  {
    title: "Campus participation",
    body: "Use UNiSO to coordinate student groups, ask questions in forums, share study links, and list campus events or internships. Do not post spam, harassment, unlawful material, or private personal information belonging to others.",
  },
  {
    title: "Account responsibility",
    body: "Keep your login credentials and two-factor backup codes confidential. You are responsible for activity performed through your account. Report suspected unauthorized access through the Support page immediately.",
  },
  {
    title: "User-submitted links & content",
    body: "UNiSO accepts external HTTP/HTTPS links for resources, event registrations, and internship applications. Publishers remain responsible for the accuracy and safety of the destinations they share.",
  },
  {
    title: "Service availability",
    body: "UNiSO is provided as a campus community platform and may undergo maintenance, rate limiting, or updates to protect reliability and security. Features and limits may evolve as the product matures.",
  },
  {
    title: "Account removal",
    body: "You may delete your account at any time from Profile. Content posted to shared forums or groups may remain attributed without your account reference or be removed by maintainers when necessary.",
  },
];

export default function TermsPage() {
  useEffect(() => {
    document.title = "Terms of use (draft) | UNiSO";
  }, []);

  return (
    <MainLayout>
      <article className="campus-container max-w-3xl py-10 sm:py-14">
        <p className="inline-flex rounded-full border border-warning/40 bg-warning/10 px-3 py-1 text-xs font-medium text-warning">
          Draft for legal review
        </p>
        <h1 className="mt-4 text-3xl font-semibold sm:text-4xl">Terms of use</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          These draft terms outline expected conduct on UNiSO. Obtain legal review before operating commercially or across multiple institutions.
        </p>
        <div className="mt-8 divide-y divide-border border-y border-border">
          {sections.map((section) => (
            <section key={section.title} className="py-6">
              <h2 className="text-lg font-semibold">{section.title}</h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{section.body}</p>
            </section>
          ))}
        </div>
        <p className="mt-6 text-sm text-muted-foreground">
          Need to report an issue or policy violation? Contact us via{" "}
          <Link href="/support" className="font-medium text-primary underline-offset-4 hover:underline">
            Support
          </Link>
          .
        </p>
      </article>
    </MainLayout>
  );
}
