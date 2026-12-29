import { useState, type ChangeEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Library, Link2, Plus } from 'lucide-react';
import { ExternalAction, httpUrl } from '@/components/opportunities/ExternalAction';
import { OpportunityItem, OpportunityList, requestError } from '@/components/opportunities/OpportunityList';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { apiRequest } from '@/lib/queryClient';

interface Resource {
  id: number;
  title: string;
  resource_url: string;
  description: string | null;
  resource_type: string | null;
  category: string | null;
}

const emptyDraft = { title: '', resource_url: '', description: '', category: '' };

function ShareResource() {
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(emptyDraft);
  const [validation, setValidation] = useState('');
  const share = useMutation({
    mutationFn: async (data: typeof emptyDraft) => {
      const response = await apiRequest('POST', '/api/resources', { ...data, resource_type: 'link' });
      if (response.headers.get('content-type')?.includes('text/html')) throw new Error('Unexpected response');
    },
    onSuccess: () => {
      setDraft(emptyDraft);
      setOpen(false);
      void client.invalidateQueries({ queryKey: ['/api/resources'] });
    },
    retry: false,
  });

  function field(key: keyof typeof emptyDraft) {
    return {
      name: key,
      value: draft[key],
      onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        setDraft({ ...draft, [key]: event.target.value });
        setValidation('');
        if (share.isError) share.reset();
      },
    };
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      {share.isSuccess && <span role="status" className="text-sm text-muted-foreground">Resource shared.</span>}
      <Dialog open={open} onOpenChange={next => {
        if (share.isPending) return;
        if (next) share.reset();
        setOpen(next);
      }}>
        <DialogTrigger asChild>
          <Button><Plus aria-hidden="true" />Share a link</Button>
        </DialogTrigger>
        <DialogContent className="max-h-[90dvh] overflow-y-auto border-border text-foreground">
          <DialogHeader>
            <DialogTitle>Share a resource</DialogTitle>
            <DialogDescription>Resource links must start with http:// or https://.</DialogDescription>
          </DialogHeader>
          <form onSubmit={event => {
            event.preventDefault();
            if (share.isPending) return;
            const title = draft.title.trim();
            const category = draft.category.trim();
            const description = draft.description.trim();
            const url = httpUrl(draft.resource_url);
            if (!title || !category) return setValidation('Enter a title and category.');
            if (!description || description.length > 10000) return setValidation('Enter a description of up to 10,000 characters.');
            if (!url) return setValidation('Enter a valid HTTP or HTTPS URL without credentials.');
            if (url.href.length > 2048) return setValidation('Enter a URL of up to 2,048 characters.');
            share.mutate({ title, category, resource_url: url.href, description });
          }}>
            <fieldset disabled={share.isPending} className="grid min-w-0 gap-4 text-sm font-medium [&_label]:grid [&_label]:gap-1.5">
              <label>Title<Input {...field('title')} required maxLength={200} /></label>
              <label>Resource URL<Input {...field('resource_url')} type="url" required maxLength={2048} placeholder="https://" /></label>
              <label>Category<Input {...field('category')} required maxLength={50} list="filter-options" /></label>
              <label>Description<Textarea {...field('description')} required maxLength={10000} rows={3} /></label>
              {(validation || share.isError) && (
                <p role="alert" className="text-destructive">{validation || requestError(share.error, 'share a resource')}</p>
              )}
              <DialogFooter className="gap-2">
                <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                <Button type="submit"><Link2 aria-hidden="true" />{share.isPending ? 'Sharing...' : 'Share link'}</Button>
              </DialogFooter>
            </fieldset>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function ResourcesPage() {
  return (
    <OpportunityList<Resource> title="Resources" icon={Library} endpoint="/api/resources" action={<ShareResource />}
      renderRow={resource => {
        const url = httpUrl(resource.resource_url);
        if (!url) return null;
        return (
          <OpportunityItem title={resource.title} tags={[resource.category, resource.resource_type]}
            description={resource.description} action={<ExternalAction url={url} label="Open resource" title={resource.title} />}>
            <span><Link2 aria-hidden="true" />{url.host}</span>
          </OpportunityItem>
        );
      }} />
  );
}