import { useEffect } from "react";
import { Link } from "wouter";
import MainLayout from "@/components/layout/MainLayout";

const sections = [
  {
    title: "What we collect",
    body: "When you create an account, UNiSO stores your name, email address, optional phone number (only if you enable SMS verification or 2FA), and a salted password hash. When you participate on campus, we store the groups you join or create, forum threads and replies, events, internships, shared resource links, and any message submitted through the support form.",
  },
  {
    title: "Security & verification records",
    body: "Verification codes (OTP), password reset tokens, and 2FA backup codes are stored only as cryptographic hashes with expiration times. Basic security events (sign-in attempts, password changes, 2FA updates, and rate-limit events) are recorded in audit logs to protect accounts and prevent abuse.",
  },
  {
    title: "Cookies & theme preference",
    body: "UNiSO uses first-party HttpOnly cookies for your authenticated session, pending two-factor verification, and optional 30-day trusted-device remembrance. Your light/dark theme preference is stored locally in your browser via localStorage. No third-party advertising trackers are used.",
  },
  {
    title: "Your controls",
    body: "Signed-in members can update their name or phone number, change their password, configure two-factor authentication, review recent account activity, and permanently delete their account from the Profile page. Deleting your account removes your login credentials, verification tokens, trusted devices, backup codes, and group memberships.",
  },
  {
    title: "External links",
    body: "Resource links, event registrations, and internship applications open external websites supplied by publishers. UNiSO does not control those external sites or their privacy practices.",
  },
];

export default function PrivacyPage() {
  useEffect(() => {
    document.title = "Privacy policy (draft) | UNiSO";
  }, []);

  return (
    <MainLayout>
      <article className="campus-container max-w-3xl py-10 sm:py-14">
        <p className="inline-flex rounded-full border border-warning/40 bg-warning/10 px-3 py-1 text-xs font-medium text-warning">
          Draft for legal review
        </p>
        <h1 className="mt-4 text-3xl font-semibold sm:text-4xl">Privacy policy</h1>
        <p className="mt-3 text-sm text-muted-foreground">
          This draft explains how the UNiSO web application handles account and campus data. Have legal counsel review and finalize this notice before opening broad public registration.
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
          Questions or data requests? Visit{" "}
          <Link href="/support" className="font-medium text-primary underline-offset-4 hover:underline">
            Support
          </Link>{" "}
          or manage your account in{" "}
          <Link href="/profile" className="font-medium text-primary underline-offset-4 hover:underline">
            Profile
          </Link>
          .
        </p>
      </article>
    </MainLayout>
  );
}
