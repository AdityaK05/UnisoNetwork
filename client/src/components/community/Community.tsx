import type { ReactNode } from "react";
import { useLocation, useSearch } from "wouter";
import { ArrowLeft, ArrowRight, Loader2, RefreshCw, Search } from "lucide-react";
import MainLayout from "@/components/layout/MainLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { filterLimit, maxOffset, pageSize, queryLimit, requestStatus, searchText } from "./data";

export function CommunityPage({ title, actions, children }: {
  title: string;
  actions: ReactNode;
  children: ReactNode;
}) {
  return (
    <MainLayout>
      <div className="mx-auto max-w-6xl bg-background px-4 py-8 text-foreground sm:px-6">
        <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-2xl font-semibold sm:text-3xl">{title}</h1>
          <div className="flex flex-wrap items-center gap-2">{actions}</div>
        </header>
        {children}
      </div>
    </MainLayout>
  );
}

export { pageSize };

export function useListFilters() {
  const [path, navigate] = useLocation();
  const search = new URLSearchParams(useSearch());
  const query = searchText(search.get("q"), queryLimit);
  const category = searchText(search.get("category"), filterLimit);
  const requested = Number(search.get("page"));
  const page = Number.isInteger(requested) && requested > 0 && requested <= maxOffset / pageSize + 1 ? requested : 1;
  const offset = (page - 1) * pageSize;

  function apply(nextQuery = "", nextCategory = "", nextPage = 1) {
    const next = new URLSearchParams();
    if (nextQuery) next.set("q", nextQuery);
    if (nextCategory) next.set("category", nextCategory);
    if (nextPage > 1) next.set("page", String(nextPage));
    navigate(next.toString() ? `${path}?${next}` : path);
  }

  return { query, category, page, offset, apply };
}

type Filters = ReturnType<typeof useListFilters>;

export function ListSearch({ filters, categories, label }: {
  filters: Filters;
  categories: string[];
  label: string;
}) {
  const { query, category, apply } = filters;
  return (
    <form
      role="search"
      aria-label={label}
      key={JSON.stringify([query, category, filters.page])}
      className="mb-5 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto_auto]"
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        apply(searchText(String(form.get("q")), queryLimit), searchText(String(form.get("category")), filterLimit));
      }}
    >
      <Input name="q" type="search" maxLength={queryLimit} aria-label={label} placeholder={label} defaultValue={query} />
      <select
        className="h-10 min-w-0 rounded-md border border-border bg-background px-3 text-sm focus-visible:ring-2 focus-visible:ring-ring sm:max-w-48"
        name="category" aria-label="Category" defaultValue={category}
      >
        <option value="">All categories</option>
        {category && !categories.includes(category) && <option>{category}</option>}
        {categories.map((name) => <option key={name}>{name}</option>)}
      </select>
      <Button type="submit" variant="outline" className="gap-2">
        <Search aria-hidden="true" className="h-4 w-4" /> Search
      </Button>
      {(query || category) && <Button type="button" variant="ghost" onClick={() => apply()}>Clear filters</Button>}
    </form>
  );
}

export function Pagination({ filters, hasNext }: { filters: Filters; hasNext: boolean }) {
  const { query, category, page, apply } = filters;
  if (page === 1 && !hasNext) return null;
  return (
    <nav aria-label="Pagination" className="mt-5 flex flex-wrap items-center justify-between gap-2">
      <Button variant="outline" size="sm" disabled={page === 1} onClick={() => apply(query, category, page - 1)}>
        <ArrowLeft aria-hidden="true" className="mr-1 h-4 w-4" /> Previous
      </Button>
      <span role="status" className="text-sm text-muted-foreground">Page {page}</span>
      <Button variant="outline" size="sm" disabled={!hasNext || filters.offset >= maxOffset} onClick={() => apply(query, category, page + 1)}>
        Next <ArrowRight aria-hidden="true" className="ml-1 h-4 w-4" />
      </Button>
    </nav>
  );
}

export function RequestError({ error, message, retry }: {
  error: unknown;
  message: string;
  retry?: () => void;
}) {
  const status = requestStatus(error);
  const reason = status === 401 ? "Your session has expired. Please sign in again."
    : status === 403 ? "You don't have permission to do that."
    : status === 429 ? "Too many requests. Please wait before trying again."
    : message;
  return (
    <div role="alert" className="my-3 flex flex-wrap items-center gap-3 rounded-md border border-border bg-card p-3 text-sm">
      <span className="text-destructive">{reason}</span>
      {retry && <Button type="button" size="sm" variant="outline" onClick={retry}>
        <RefreshCw aria-hidden="true" className="mr-2 h-4 w-4" /> Retry
      </Button>}
    </div>
  );
}

export function ListState({ loading, paused, children }: { loading?: boolean; paused?: boolean; children: ReactNode }) {
  return (
    <div role="status" className="flex items-center justify-center gap-2 py-8 text-center text-sm text-muted-foreground">
      {loading && !paused && <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin motion-reduce:animate-none" />}
      {paused ? "Waiting for a connection." : children}
    </div>
  );
}

export function PostedAt({ value }: { value: string }) {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) return null;
  return <time dateTime={date.toISOString()}>{date.toLocaleDateString(undefined, { dateStyle: "medium" })}</time>;
}