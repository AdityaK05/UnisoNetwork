import { useEffect, useState, type ReactNode } from 'react';
import { useLocation, useSearch } from 'wouter';
import { ArrowLeft, ArrowRight, CircleAlert, Download, Loader2, Rows3, Search, SearchX, type LucideIcon } from 'lucide-react';
import { filterLimit, maxOffset, pageSize, queryLimit, requestStatus, searchText, useCommunityList } from '@/components/community/data';
import MainLayout from '@/components/layout/MainLayout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { downloadCsv } from '@/lib/csv';

const filters = {
  '/api/events': { key: 'event_type' as const, label: 'Event type', options: ['workshop', 'seminar', 'networking'] },
  '/api/internships': { key: 'domain' as const, label: 'Domain', options: ['tech', 'design', 'marketing'] },
  '/api/resources': { key: 'category' as const, label: 'Category', options: ['academic', 'career', 'skill-building'] },
};

export function requestError(error: unknown, action: string) {
  const status = requestStatus(error);
  if (status === 401) return `Sign in to ${action}.`;
  if (status === 403) return `You don't have permission to ${action}.`;
  if (status === 429) return 'Too many requests. Please wait before trying again.';
  return `Unable to ${action}. Please try again.`;
}

type ListProps<Row> = {
  endpoint: keyof typeof filters;
  title: string;
  icon: LucideIcon;
  action?: ReactNode;
  renderRow: (row: Row) => ReactNode;
};

export function OpportunityList<Row extends { id: number }>({
  endpoint, title, icon: Icon, action, renderRow,
}: ListProps<Row>) {
  const [path, navigate] = useLocation();
  const search = useSearch();
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    document.title = `${title} | UNiSO`;
  }, [title]);

  const params = new URLSearchParams(search);
  const filter = filters[endpoint];
  const query = searchText(params.get('q'), queryLimit);
  const value = searchText(params.get(filter.key), filterLimit);
  const start = Number(params.get('offset'));
  const offset = Number.isSafeInteger(start) && start > 0 && start <= maxOffset && start % pageSize === 0 ? start : 0;
  const list = useCommunityList<Row>(endpoint, { offset, query, category: value, filterKey: filter.key });

  function update(nextOffset: number, nextQuery = query, nextValue = value) {
    const next = new URLSearchParams(search);
    for (const [key, text] of [['q', nextQuery], [filter.key, nextValue], ['offset', nextOffset ? String(nextOffset) : '']]) {
      if (text) next.set(key, text);
      else next.delete(key);
    }
    navigate(`${path}${next.size ? `?${next}` : ''}${window.location.hash}`);
  }

  const name = title.toLowerCase();
  const hasNext = list.isSuccess && list.data.hasNext;
  const rows = list.data?.items.flatMap(row => {
    const content = renderRow(row);
    return content ? [<li key={row.id} className={compact ? 'min-w-0 px-4 py-2.5' : 'min-w-0 p-4 sm:p-5'}>{content}</li>] : [];
  });

  function exportPageCsv() {
    const items = list.data?.items as Record<string, unknown>[] | undefined;
    if (!items?.length) return;
    const keys = Object.keys(items[0]).filter(key => typeof items[0][key] !== 'object');
    downloadCsv(`uniso-${name}-page-${offset / pageSize + 1}.csv`, keys, items.map(item => keys.map(key => item[key])));
  }

  return (
    <MainLayout>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 bg-background text-foreground">
        <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <h1 className="flex items-center gap-3 text-2xl font-semibold sm:text-3xl">
            <Icon aria-hidden="true" className="h-7 w-7 text-primary" />{title}
          </h1>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setCompact(prev => !prev)} aria-pressed={compact}>
              <Rows3 aria-hidden="true" />{compact ? 'Comfortable' : 'Compact'}
            </Button>
            {list.isSuccess && list.data.items.length > 0 && (
              <Button type="button" variant="outline" size="sm" onClick={exportPageCsv}>
                <Download aria-hidden="true" />Export CSV
              </Button>
            )}
            {action}
          </div>
        </header>
        <SearchForm key={JSON.stringify([query, value])} name={name} query={query} value={value}
          filter={filter} onSearch={(term, selection) => update(0, term, selection)} />
        <section aria-label={`${title} results`} aria-busy={list.isFetching} className="mt-5">
          {list.isPending ? (
            <p role="status" className="flex items-center justify-center gap-2 py-12 text-muted-foreground">
              <Loader2 aria-hidden="true" className="h-5 w-5 animate-spin" />Loading {name}...
            </p>
          ) : list.isError ? (
            <div role="alert" className="flex flex-col items-center gap-3 rounded-lg border border-border bg-card p-6 text-center">
              <CircleAlert aria-hidden="true" className="h-6 w-6 text-destructive" />
              {requestError(list.error, `view ${name}`)}
              <Button variant="outline" disabled={list.isFetching} onClick={() => list.refetch()}>Retry</Button>
            </div>
          ) : rows?.length ? (
            <ul className="divide-y divide-border rounded-lg border border-border bg-card">{rows}</ul>
          ) : (
            <div role="status" className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border p-8 text-center text-muted-foreground">
              <SearchX aria-hidden="true" className="h-6 w-6" />
              {list.data.items.length ? 'No valid resource links on this page.' : offset ? `No more ${name}.` :
                query || value ? `No ${name} match your search.` : `No ${name} available.`}
            </div>
          )}
          {(offset > 0 || hasNext) && (
            <nav aria-label={`${title} pages`} className="mt-5 flex items-center justify-between gap-2">
              <Button size="sm" variant="outline" disabled={!offset} onClick={() => update(offset - pageSize)}>
                <ArrowLeft aria-hidden="true" className="mr-1 h-4 w-4" />Previous
              </Button>
              <span aria-current="page" className="text-sm text-muted-foreground">Page {offset / pageSize + 1}</span>
              <Button size="sm" variant="outline" disabled={!hasNext} onClick={() => update(offset + pageSize)}>
                Next<ArrowRight aria-hidden="true" className="ml-1 h-4 w-4" />
              </Button>
            </nav>
          )}
        </section>
      </div>
    </MainLayout>
  );
}

export function OpportunityItem({ title, tags, description, children, action }: {
  title: string;
  tags: (string | null)[];
  description: string | null;
  children: ReactNode;
  action: ReactNode;
}) {
  return (
    <article className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0 space-y-2 [overflow-wrap:anywhere]">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-semibold leading-snug">{title}</h2>
          {tags.map((tag, index) => tag && <Badge key={index} variant="secondary">{tag}</Badge>)}
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground [&>span]:inline-flex [&>span]:items-center [&>span]:gap-1.5 [&_svg]:size-4 [&_svg]:shrink-0">
          {children}
        </div>
        {description && (description.length > 240 ? (
          <details className="text-sm">
            <summary className="cursor-pointer font-medium text-primary">Description</summary>
            <p className="mt-2 whitespace-pre-line leading-relaxed">{description}</p>
          </details>
        ) : <p className="text-sm leading-relaxed">{description}</p>)}
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-2 text-sm text-muted-foreground">{action}</div>
    </article>
  );
}

function SearchForm({ name, query, value, filter, onSearch }: {
  name: string;
  query: string;
  value: string;
  filter: typeof filters[keyof typeof filters];
  onSearch: (query: string, value: string) => void;
}) {
  const [term, setTerm] = useState(query);
  const [selection, setSelection] = useState(value);
  return (
    <form role="search" aria-label={`Search ${name}`} className="flex flex-wrap items-end gap-3"
      onSubmit={event => {
        event.preventDefault();
        onSearch(searchText(term, queryLimit), searchText(selection, filterLimit));
      }}>
      <label className="min-w-0 basis-full space-y-1.5 text-sm font-medium sm:flex-1">
        Search {name}
        <Input type="search" name="q" maxLength={queryLimit} value={term} onChange={event => setTerm(event.target.value)} />
      </label>
      <label className="min-w-0 flex-1 basis-36 space-y-1.5 text-sm font-medium sm:max-w-52">
        {filter.label}
        <Input list="filter-options" name={filter.key} placeholder="All" maxLength={filterLimit}
          value={selection} onChange={event => setSelection(event.target.value)} />
      </label>
      <datalist id="filter-options">{filter.options.map(option => <option key={option} value={option} />)}</datalist>
      <Button type="submit" className="gap-2"><Search aria-hidden="true" className="h-4 w-4" />Search</Button>
      <Button type="button" variant="ghost" disabled={!term && !selection && !query && !value} onClick={() => {
        setTerm('');
        setSelection('');
        onSearch('', '');
      }}>Clear</Button>
    </form>
  );
}