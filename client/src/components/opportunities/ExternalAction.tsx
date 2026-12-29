import { ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function httpUrl(value: unknown): URL | null {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  if (!/^https?:\/\/[^/\\]/i.test(text) || /[\s\\]/.test(text)) return null;
  try {
    const url = new URL(text);
    return url.hostname && !url.username && !url.password ? url : null;
  } catch {
    return null;
  }
}

export function ExternalAction({ url, label, title }: { url: URL; label: string; title: string }) {
  return (
    <Button asChild size="sm" className="shrink-0 gap-2 bg-primary text-primary-foreground">
      <a href={url.href} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">
        {label}
        <span className="sr-only">: {title} (opens in a new tab)</span>
        <ExternalLink aria-hidden="true" className="h-4 w-4" />
      </a>
    </Button>
  );
}