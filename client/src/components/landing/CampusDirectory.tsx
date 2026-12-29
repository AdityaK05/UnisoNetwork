import { ArrowRight } from "lucide-react";
import { Link } from "wouter";
import { campusLinks } from "@/components/layout/navigation";

const iconTints: Record<string, string> = {
  "/groups": "bg-primary/10 text-brand",
  "/forums": "bg-secondary text-campus-teal",
  "/events": "bg-destructive/10 text-campus-coral",
  "/internships": "bg-primary/10 text-brand",
  "/resources": "bg-secondary text-campus-teal",
};

const cardSpans: Record<string, string> = {
  "/groups": "md:col-span-1 lg:col-span-3",
  "/forums": "md:col-span-1 lg:col-span-3",
  "/events": "md:col-span-1 lg:col-span-2",
  "/internships": "md:col-span-1 lg:col-span-2",
  "/resources": "md:col-span-2 lg:col-span-2",
};

export default function CampusDirectory({ signedIn }: { signedIn: boolean }) {
  return (
    <section className="campus-container py-12 sm:py-16" aria-labelledby="campus-heading">
      <div className="max-w-xl">
        <h2 id="campus-heading" className="text-2xl font-semibold tracking-[-0.025em] sm:text-3xl">
          {signedIn ? "Your campus" : "Inside UNiSO"}
        </h2>
        <p className="mt-2 text-sm leading-6 text-muted-foreground sm:text-base">
          {signedIn
            ? "Jump straight into your groups, discussions, events, internships, or study links."
            : "Five core sections built around what students share and look for every week."}
        </p>
      </div>

      <ul className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-6">
        {campusLinks.map(({ href, label, icon: Icon, description }, index) => {
          const wide = index < 2;
          const tint = iconTints[href] ?? "bg-muted text-foreground";
          const span = cardSpans[href] ?? "lg:col-span-2";
          const content = (
            <div className={`flex h-full ${wide ? "items-start gap-4 sm:items-center sm:gap-5" : "flex-col justify-between gap-4"}`}>
              <div className={`flex ${wide ? "min-w-0 flex-1 items-start gap-4" : "flex-col gap-3"}`}>
                <span className={`grid size-11 shrink-0 place-items-center rounded-lg ${tint}`}>
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h3 className="text-base font-semibold text-foreground sm:text-lg">{label}</h3>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">{description}</p>
                </div>
              </div>
              {signedIn && (
                <span className={`inline-flex items-center gap-1 text-sm font-medium text-brand ${wide ? "shrink-0" : ""}`}>
                  {!wide && <span>Open</span>}
                  <ArrowRight
                    className="size-4 transition-transform duration-150 group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </span>
              )}
            </div>
          );

          return (
            <li key={href} className={span}>
              {signedIn ? (
                <Link
                  href={href}
                  className="group surface-drop block h-full rounded-xl border border-border bg-card p-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:p-6"
                >
                  {content}
                </Link>
              ) : (
                <div className="surface-drop h-full rounded-xl border border-border bg-card p-5 sm:p-6">
                  {content}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
