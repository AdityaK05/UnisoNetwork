import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { MessageSquare, Send } from "lucide-react";
import { postCommunity } from "./data";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ListState, PostedAt, RequestError } from "./Community";
import { pageSize, useCommunityList } from "./data";

type Post = {
  id: number | string;
  content: string;
  author_name: string | null;
  created_at: string;
};

export type Thread = Post & {
  title: string;
  category: string;
  reply_count: number | string;
};

function Byline({ post }: { post: Post }) {
  return <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
    <span>{post.author_name || "Unknown author"}</span>
    <PostedAt value={post.created_at} />
  </span>;
}

export function ThreadRow({ thread }: { thread: Thread }) {
  const client = useQueryClient();
  const resource = `/api/forums/${encodeURIComponent(thread.id)}/posts`;
  const [open, setOpen] = useState(false);
  const [offset, setOffset] = useState(0);
  const [content, setContent] = useState("");
  const replies = useCommunityList<Post>(resource, { offset, enabled: open });
  const reply = useMutation({
    mutationFn: () => postCommunity(resource, { content: content.trim() }),
    onSuccess: async () => {
      setContent("");
      setOffset(0);
      await Promise.all([resource, "/api/forums"].map((path) => client.invalidateQueries({ queryKey: [path] })));
    },
  });

  return (
    <li className="p-4 [overflow-wrap:anywhere] sm:px-5">
      <Dialog open={open} onOpenChange={setOpen}>
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="min-w-0 font-semibold">
            <DialogTrigger className="text-left underline-offset-4 hover:underline focus-visible:underline">
              {thread.title}
              <span className="sr-only">: read and reply</span>
            </DialogTrigger>
          </h2>
          <Badge variant="secondary">{thread.category}</Badge>
        </div>
        <p className="my-2 line-clamp-2 text-sm text-muted-foreground">{thread.content}</p>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Byline post={thread} />
          <Button variant="ghost" size="sm" className="gap-2 text-primary" aria-haspopup="dialog" onClick={() => setOpen(true)}>
            <MessageSquare aria-hidden="true" className="h-4 w-4" />
            {thread.reply_count} {Number(thread.reply_count) === 1 ? "reply" : "replies"}
            <span className="sr-only"> to {thread.title}</span>
          </Button>
        </div>
        <DialogContent className="max-h-[85dvh] w-11/12 overflow-y-auto rounded-lg [overflow-wrap:anywhere] sm:max-w-2xl">
          <DialogTitle className="pr-6">{thread.title}</DialogTitle>
          <DialogDescription><Byline post={thread} /></DialogDescription>
          <p className="whitespace-pre-wrap text-sm leading-6">{thread.content}</p>
          <form className="space-y-2 border-t border-border pt-4" onSubmit={(event) => {
            event.preventDefault();
            if (content.trim() && !reply.isPending && replies.isSuccess) reply.mutate();
          }}>
            <Label htmlFor={`reply-${thread.id}`}>Your reply</Label>
            <Textarea id={`reply-${thread.id}`} rows={3} maxLength={20000} required disabled={reply.isPending}
              value={content} onChange={(event) => {
                if (reply.isSuccess || reply.isError) reply.reset();
                setContent(event.target.value);
              }} />
            {reply.isError && <RequestError error={reply.error} message="Couldn't send your reply. Please try again." />}
            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" size="sm" className="gap-2" disabled={!content.trim() || reply.isPending || !replies.isSuccess}>
                <Send aria-hidden="true" className="h-4 w-4" />
                {reply.isPaused ? "Waiting for connection..." : reply.isPending ? "Sending..." : "Post reply"}
              </Button>
              {reply.isSuccess && <span role="status" className="text-sm">Reply posted.</span>}
            </div>
          </form>
          <h3 className="font-semibold">Replies</h3>
          {replies.isPending ? (
            <ListState loading paused={replies.isPaused}>Loading replies...</ListState>
          ) : replies.isError ? (
            <RequestError error={replies.error} message="Couldn't load replies." retry={() => replies.refetch()} />
          ) : <>
            {replies.data.items.length ? (
              <ol className="divide-y divide-border">
                {replies.data.items.map((post) => (
                  <li key={post.id} className="space-y-2 py-3">
                    <Byline post={post} />
                    <p className="whitespace-pre-wrap text-sm leading-6">{post.content}</p>
                  </li>
                ))}
              </ol>
            ) : <ListState>{offset ? "No older replies." : "No replies yet."}</ListState>}
            {(offset > 0 || replies.data.hasNext) && (
              <nav aria-label="Reply pages" className="flex flex-wrap justify-between gap-2">
                <Button variant="outline" size="sm" disabled={!offset} onClick={() => setOffset(offset - pageSize)}>Newer replies</Button>
                <Button variant="outline" size="sm" disabled={!replies.data.hasNext} onClick={() => setOffset(offset + pageSize)}>Older replies</Button>
              </nav>
            )}
          </>}
        </DialogContent>
      </Dialog>
    </li>
  );
}