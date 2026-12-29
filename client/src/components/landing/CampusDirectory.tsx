import { ArrowRight } from "lucide-react";
import { Link } from "wouter";
import { campusLinks } from "@/components/layout/navigation";

export default function CampusDirectory({ signedIn }: { signedIn: boolean }) {
  return (
    <section className="campus-container py-12 sm:py-16 lg:py-20" aria-labelledby="campus-heading">
      <div className="grid gap-8 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.4fr)] lg:gap-16">
        <div className="max-w-sm">
          <h2 id="campus-heading" className="text-2xl font-semibold tracking-[-0.025em] sm:text-3xl">
            {signedIn ? "Your campus" : "Inside UNiSO"}
          </h2>
          <p className="mt-3 text-sm leading-6 text-muted-foreground sm:text-base sm:leading-7">
            {signedIn
              ? "Jump straight into your groups, discussions, events, internships, or study links."
              : "Five tools built around what students actually share and look for every week."}
          </p>
        </div>
        <ul className="divide-y divide-border border-y border-border">
          {campusLinks.map(({ href, label, icon: Icon, color, description }) => {
            const inner = (
              <>
                <span className="grid size-11 shrink-0 place-items-center rounded-lg border border-border bg-card shadow-[var(--shadow-sm)]">
                  <Icon className={`size-5 ${color}`} aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="flex items-center gap-2 text-base font-semibold text-foreground sm:text-lg">
                    {label}
                  </h3>
                  <p className="mt-0.5 text-sm leading-6 text-muted-foreground">{description}</p>
                </div>
                {signedIn && (
                  <ArrowRight
                    className="size-4 shrink-0 text-muted-foreground transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-brand"
                    aria-hidden="true"
                  />
                )}
              </>
            );
            return (
              <li key={href}>
                {signedIn ? (
                  <Link
                    href={href}
                    className="group flex items-center gap-4 px-2 py-4 transition-[background-color,transform] duration-150 hover:bg-muted/60 sm:px-3 sm:py-5"
                  >
                    {inner}
                  </Link>
                ) : (
                  <div className="flex items-center gap-4 px-1 py-4 sm:py-5">{inner}</div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
