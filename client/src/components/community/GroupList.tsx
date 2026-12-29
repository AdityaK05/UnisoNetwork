import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Check, Lock, UserPlus, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { ListState, PostedAt, RequestError } from "./Community";
import { postCommunity, refreshGroups, requestStatus, type CommunityGroup, type useMyGroups } from "./data";

function GroupMeta({ group }: { group: CommunityGroup }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
      <span className="inline-flex items-center gap-1">
        <Users aria-hidden="true" className="h-4 w-4" />
        {group.member_count} {Number(group.member_count) === 1 ? "member" : "members"}
      </span>
      {group.creator_name && <span>Created by {group.creator_name}</span>}
      <PostedAt value={group.created_at} />
      {group.privacy !== "public" && <span className="inline-flex items-center gap-1 capitalize">
        <Lock aria-hidden="true" className="h-3 w-3" /> {group.privacy || "Restricted"}
      </span>}
    </div>
  );
}

export function GroupList({ groups, memberships }: {
  groups: CommunityGroup[];
  memberships: ReturnType<typeof useMyGroups>;
}) {
  const client = useQueryClient();
  const joined = new Set(memberships.data?.map((group) => String(group.id)));
  const join = useMutation({
    mutationFn: (group: CommunityGroup) => postCommunity(`/api/groups/${encodeURIComponent(group.id)}/join`),
    onSuccess: () => refreshGroups(client),
    onError: (error) => {
      if (requestStatus(error) === 409) return refreshGroups(client);
    },
  });

  function action(group: CommunityGroup) {
    if (!memberships.isSuccess) return null;
    if (joined.has(String(group.id))) return (
      <span className="inline-flex items-center gap-1 text-sm font-medium text-primary">
        <Check aria-hidden="true" className="h-4 w-4" /> Joined
      </span>
    );
    if (group.privacy !== "public") return null;
    const pending = join.isPending && join.variables.id === group.id;
    return (
      <Button
        size="sm" variant="outline" disabled={join.isPending || memberships.isFetching}
        onClick={() => join.mutate(group)} aria-label={`Join ${group.name}`}
      >
        <UserPlus aria-hidden="true" className="mr-2 h-4 w-4" />{pending ? "Joining..." : "Join"}
      </Button>
    );
  }

  return <>
    {join.isError && <RequestError error={join.error} message={requestStatus(join.error) === 409 ? "Membership changed. Check your groups." : `Couldn't join ${join.variables.name}. Please try again.`} />}
    {join.isPaused && <ListState paused>Joining...</ListState>}
    {join.isSuccess && <p role="status" className="mb-3 text-sm">Joined {join.variables.name}.</p>}
    {memberships.isPending && <ListState loading paused={memberships.isPaused}>Checking memberships...</ListState>}
    {memberships.isError && <RequestError error={memberships.error} message="Couldn't check your memberships. Joining is unavailable." retry={() => memberships.refetch()} />}
    <ul className="divide-y divide-border rounded-lg border border-border bg-card">
      {groups.map((group) => (
        <li key={group.id} className="flex flex-col gap-3 p-4 [overflow-wrap:anywhere] sm:flex-row sm:items-center sm:gap-6 sm:px-5">
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Dialog>
                <h2 className="min-w-0 font-semibold">
                  <DialogTrigger className="text-left underline-offset-4 hover:underline focus-visible:underline">
                    {group.name}
                  </DialogTrigger>
                </h2>
                <DialogContent className="max-h-[85dvh] w-11/12 overflow-y-auto rounded-lg [overflow-wrap:anywhere]">
                  <DialogTitle className="pr-6">{group.name}</DialogTitle>
                  <DialogDescription>{group.category} &middot; {group.privacy}</DialogDescription>
                  <p className="whitespace-pre-wrap text-sm leading-6">{group.description}</p>
                  <GroupMeta group={group} />
                </DialogContent>
              </Dialog>
              {group.category && <Badge variant="secondary">{group.category}</Badge>}
            </div>
            {group.description && <p className="line-clamp-2 text-sm text-muted-foreground">{group.description}</p>}
            <GroupMeta group={group} />
          </div>
          {action(group)}
        </li>
      ))}
    </ul>
  </>;
}