import { useEffect, useState } from "react";
import { CheckCircle2, LifeBuoy, Send } from "lucide-react";
import { Link } from "wouter";
import { FormError, useSubmission } from "@/components/auth/AuthForm";
import MainLayout from "@/components/layout/MainLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/AuthContext";
import { apiRequest } from "@/lib/queryClient";

const topics = [
  { value: "bug", label: "Bug report" },
  { value: "account", label: "Account or sign-in issue" },
  { value: "feedback", label: "Product feedback" },
  { value: "security", label: "Security concern" },
  { value: "other", label: "Other" },
] as const;

export default function SupportPage() {
  const { user } = useAuth();
  const [name, setName] = useState(user?.name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [topic, setTopic] = useState<string>("feedback");
  const [message, setMessage] = useState("");
  const [reference, setReference] = useState<number | null>(null);
  const { pending, error, setError, run } = useSubmission();

  useEffect(() => {
    document.title = "Support | UNiSO";
  }, []);

  useEffect(() => {
    if (user) {
      setName((prev) => prev || user.name);
      setEmail((prev) => prev || user.email);
    }
  }, [user]);

  return (
    <MainLayout>
      <div className="campus-container max-w-2xl py-10 sm:py-14">
        <header className="space-y-2">
          <h1 className="flex items-center gap-2.5 text-3xl font-semibold">
            <LifeBuoy aria-hidden="true" className="size-7 text-brand" />
            Support &amp; feedback
          </h1>
          <p className="text-sm leading-6 text-muted-foreground">
            Report a problem, request help with your account, or share feedback directly with the UNiSO maintainers.
          </p>
        </header>

        {reference !== null ? (
          <section role="status" className="mt-8 space-y-4 rounded-lg border border-border bg-card p-6">
            <div className="flex items-center gap-2 text-success">
              <CheckCircle2 aria-hidden="true" className="size-5 shrink-0" />
              <h2 className="text-lg font-semibold text-foreground">Message received</h2>
            </div>
            <p className="text-sm text-muted-foreground">
              Reference <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-foreground">#{reference}</code>. We saved your note and will follow up using the email address you provided.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button variant="outline" onClick={() => { setReference(null); setMessage(""); }}>
                Send another message
              </Button>
              <Button asChild variant="ghost"><Link href="/">Return home</Link></Button>
            </div>
          </section>
        ) : (
          <form
            className="mt-8 space-y-5 rounded-xl border border-border bg-card p-5 shadow-[var(--shadow-md)] sm:p-6"
            aria-busy={!!pending}
            onSubmit={(event) => {
              event.preventDefault();
              if (message.trim().length < 10) {
                setError("Please share at least 10 characters so we can help.");
                return;
              }
              void run("send", async () => {
                const response = await apiRequest("POST", "/api/support", {
                  name: name.trim(),
                  email: email.trim(),
                  topic,
                  message: message.trim(),
                });
                const body = await response.json();
                setReference(typeof body?.reference === "number" ? body.reference : 0);
              });
            }}
          >
            <fieldset disabled={!!pending} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="support-name">Name</Label>
                  <Input id="support-name" required maxLength={100} value={name} onChange={(e) => setName(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="support-email">Email</Label>
                  <Input id="support-email" type="email" required maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="support-topic">Topic</Label>
                <select
                  id="support-topic"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="block h-11 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {topics.map((item) => (
                    <option key={item.value} value={item.value}>{item.label}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="support-message">Message</Label>
                <Textarea
                  id="support-message"
                  required
                  minLength={10}
                  maxLength={4000}
                  rows={5}
                  placeholder="Describe what happened or what would make UNiSO more useful."
                  value={message}
                  onChange={(e) => { setMessage(e.target.value); setError(""); }}
                />
                <p className="text-xs text-muted-foreground tabular-nums">{message.length} / 4000</p>
              </div>
              <FormError error={error} />
              <Button type="submit" disabled={!!pending}>
                <Send aria-hidden="true" />
                {pending ? "Sending..." : "Submit message"}
              </Button>
            </fieldset>
          </form>
        )}
      </div>
    </MainLayout>
  );
}
