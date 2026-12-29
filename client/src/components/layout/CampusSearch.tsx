import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, BriefcaseBusiness, CalendarDays, House, Search, type LucideIcon } from "lucide-react";
import { useLocation } from "wouter";
import { z } from "zod";
import { queryLimit, searchText } from "@/components/community/data";
import { Button } from "@/components/ui/button";
import { CommandDialog, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { useAuth } from "@/hooks/AuthContext";
import { apiRequest } from "@/lib/queryClient";
import { campusLinks } from "./navigation";

type Shortcut = { href: string; label: string; icon: LucideIcon };
const destinations = {
  event: { href: "/events", label: "Event", icon: CalendarDays },
  internship: { href: "/internships", label: "Internship", icon: BriefcaseBusiness },
  resource: { href: "/resources", label: "Resource", icon: BookOpen },
};
const resultLimit = 8;
const results = z.array(z.object({
  type: z.enum(["event", "internship", "resource"]),
  id: z.union([z.number().int().positive(), z.string().regex(/^\d+$/)]),
  title: z.string().trim().min(1),
}));

async function searchCampus(query: string) {
  const params = new URLSearchParams({ q: query, limit: String(resultLimit) });
  const response = await apiRequest("GET", `/api/search?${params}`);
  return results.parse(await response.json()).slice(0, resultLimit);
}

function SearchCommands({ accountLinks, onClose }: { accountLinks: Shortcut[]; onClose: () => void }) {
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const [input, setInput] = useState("");
  const [debounced, setDebounced] = useState("");
  const query = searchText(input, queryLimit);
  const shortcuts = [{ href: "/", label: "Home", icon: House }, ...campusLinks, ...accountLinks]
    .filter(({ label }) => label.toLowerCase().includes(query.toLowerCase()));

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(query), 250);
    return () => window.clearTimeout(timer);
  }, [query]);

  const searchable = query.length >= 2;
  const ready = searchable && query === debounced;
  const search = useQuery({
    queryKey: ["/api/search", user?.id, debounced],
    enabled: !!user && ready,
    queryFn: () => searchCampus(debounced),
  });
  const records = ready ? search.data : undefined;
  const status = searchable && (!ready || search.isPending) ? "Searching campus..."
    : ready && search.isError ? "Campus search is unavailable. Try again shortly."
    : !shortcuts.length && !records?.length ? "No matches found." : null;

  function go(href: string) {
    onClose();
    navigate(href);
  }

  return (
    <>
      <CommandInput placeholder="Search campus" maxLength={queryLimit} value={input} onValueChange={setInput} />
      <CommandList label="Campus results" className="max-h-[min(22rem,60dvh)] overscroll-contain">
        {shortcuts.length > 0 && (
          <CommandGroup heading="Pages and actions">
            {shortcuts.map(({ href, label, icon: Icon }) => (
              <CommandItem key={href} value={href} onSelect={() => go(href)}>
                <Icon aria-hidden="true" />{label}
              </CommandItem>
            ))}
          </CommandGroup>
        )}
        {records && records.length > 0 && (
          <CommandGroup heading="Campus results">
            {records.map(({ type, id, title }) => {
              const { href, icon: Icon, label } = destinations[type];
              const key = `${type}:${id}`;
              const params = new URLSearchParams({ q: searchText(title, queryLimit) });
              return (
                <CommandItem key={key} value={key} onSelect={() => go(`${href}?${params}`)}>
                  <Icon aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate">{title}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">{label}</span>
                </CommandItem>
              );
            })}
          </CommandGroup>
        )}
      </CommandList>
      <div role="status" className="text-center text-sm text-muted-foreground">
        {status && <p className="p-4">{status}</p>}
      </div>
    </>
  );
}

export default function CampusSearch({ accountLinks }: { accountLinks: Shortcut[] }) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.repeat || event.isComposing || event.altKey || event.shiftKey ||
        !(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "k") return;
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable ||
        target.closest("input, textarea, select, [role='textbox'], [role='combobox'], [role='searchbox'], [role='dialog']"))) return;
      event.preventDefault();
      previousFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setOpen(true);
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <>
      <Button ref={trigger} variant="ghost" size="icon" className="size-11" aria-label="Search campus"
        title="Search campus (Ctrl+K or Cmd+K)" aria-keyshortcuts="Control+K Meta+K" aria-haspopup="dialog"
        aria-expanded={open} onClick={() => {
          previousFocus.current = trigger.current;
          setOpen(true);
        }}>
        <Search aria-hidden="true" />
      </Button>
      <CommandDialog open={open} onOpenChange={setOpen} label="Search campus" shouldFilter={false}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          const previous = previousFocus.current;
          (previous?.isConnected && previous !== document.body ? previous : trigger.current)?.focus();
        }}>
        <SearchCommands accountLinks={accountLinks} onClose={() => setOpen(false)} />
      </CommandDialog>
    </>
  );
}