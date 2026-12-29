import { ArrowRight } from "lucide-react";
import { Link } from "wouter";
import { campusLinks } from "@/components/layout/navigation";

export default function CampusDirectory({ signedIn }: { signedIn: boolean }) {
  return (
    <section className="campus-container py-10 sm:py-14" aria-labelledby="campus-heading">
      <h2 id="campus-heading" className="text-2xl font-bold sm:text-3xl">
        {signedIn ? "Your campus" : "Explore UNiSO"}
      </h2>
      <ul className="mt-6 grid gap-x-6 sm:grid-cols-2 lg:grid-cols-5">
        {campusLinks.map(({ href, label, icon: Icon, color, description }) => {
          const content = (
            <>
              <Icon className={`size-7 shrink-0 ${color}`} aria-hidden="true" />
              <div>
                <h3 className="flex items-center gap-2 text-lg font-semibold group-hover:text-primary group-hover:underline">
                  {label} {signedIn && <ArrowRight className="size-4 text-primary" aria-hidden="true" />}
                </h3>
                <p className="mt-1 text-sm leading-6 text-muted-foreground">{description}</p>
              </div>
            </>
          );
          return (
            <li key={href} className="border-t">
              {signedIn ? (
                <Link href={href} className="group flex h-full gap-4 py-5 lg:flex-col">{content}</Link>
              ) : (
                <div className="flex gap-4 py-5 lg:flex-col">{content}</div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}