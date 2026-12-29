import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { PenLine, Send } from "lucide-react";
import { postCommunity } from "@/components/community/data";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { CommunityPage, ListSearch, ListState, Pagination, RequestError, useListFilters } from "@/components/community/Community";
import { useCommunityList } from "@/components/community/data";
import { ThreadRow, type Thread } from "@/components/community/ThreadRow";

const categories = ["General", "College Hacks", "Mental Health", "Confessions"];

function NewThread({ onPosted }: { onPosted: () => void }) {
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [content, setContent] = useState("");
  const valid = title.trim() && category && content.trim();
  const create = useMutation({
    mutationFn: () => postCommunity("/api/forums", { title: title.trim(), category, content: content.trim() }),
    onSuccess: () => client.invalidateQueries({ queryKey: ["/api/forums"] }),
  });

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="gap-2 bg-primary text-primary-foreground"><PenLine aria-hidden="true" className="h-4 w-4" />New thread</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[85dvh] w-11/12 overflow-y-auto rounded-lg sm:max-w-2xl">
        <DialogTitle>New thread</DialogTitle>
        <DialogDescription>Post a discussion to the student forums.</DialogDescription>
        <form onSubmit={(event) => {
          event.preventDefault();
          if (!valid || create.isPending) return;
          create.mutate(undefined, { onSuccess: () => {
            setOpen(false);
            setTitle("");
            setCategory("");
            setContent("");
            onPosted();
          } });
        }}>
          <fieldset disabled={create.isPending} className="min-w-0 space-y-4">
            <div className="space-y-2">
              <Label htmlFor="thread-title">Title</Label>
              <Input id="thread-title" required maxLength={200} value={title} onChange={(event) => setTitle(event.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="thread-category">Category</Label>
              <select id="thread-category" required value={category} onChange={(event) => setCategory(event.target.value)}
                className="block h-10 w-full rounded-md border border-border bg-background px-3 text-sm focus-visible:ring-2 focus-visible:ring-ring">
                <option value="" disabled>Select a category</option>
                {categories.map((option) => <option key={option}>{option}</option>)}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="thread-content">Message</Label>
              <Textarea id="thread-content" required rows={6} maxLength={20000} value={content} onChange={(event) => setContent(event.target.value)} />
            </div>
            {create.isError && <RequestError error={create.error} message="Couldn't post your thread. Please try again." />}
            <Button type="submit" disabled={create.isPending || !valid} className="gap-2">
              <Send aria-hidden="true" className="h-4 w-4" />
              {create.isPaused ? "Waiting for connection..." : create.isPending ? "Posting..." : "Post thread"}
            </Button>
          </fieldset>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default function ForumsPage() {
  const filters = useListFilters();
  const threads = useCommunityList<Thread>("/api/forums", filters);
  return (
    <CommunityPage title="Forums" actions={<NewThread onPosted={() => filters.apply()} />}>
      <ListSearch filters={filters} categories={categories} label="Search threads" />
      {threads.isPending ? (
        <ListState loading paused={threads.isPaused}>Loading threads...</ListState>
      ) : threads.isError ? (
        <RequestError error={threads.error} message="Couldn't load threads." retry={() => threads.refetch()} />
      ) : <>
        {threads.data.items.length ? (
          <ul className="divide-y divide-border rounded-lg border border-border bg-card">
            {threads.data.items.map((thread) => <ThreadRow key={thread.id} thread={thread} />)}
          </ul>
        ) : <ListState>{filters.page > 1 ? "No threads on this page." : filters.query || filters.category ? "No threads match your filters." : "No threads yet."}</ListState>}
        <Pagination filters={filters} hasNext={threads.data.hasNext} />
      </>}
    </CommunityPage>
  );
}
