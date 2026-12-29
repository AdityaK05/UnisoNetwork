import { Plus, Users } from "lucide-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { CommunityPage, ListSearch, ListState, Pagination, RequestError, useListFilters } from "@/components/community/Community";
import { GroupList } from "@/components/community/GroupList";
import { groupCategories, useCommunityList, useMyGroups, type CommunityGroup } from "@/components/community/data";

export default function ExploreGroups() {
  const filters = useListFilters();
  const groups = useCommunityList<CommunityGroup>("/api/groups", filters);
  const memberships = useMyGroups();

  return (
    <CommunityPage title="Explore groups" actions={<>
      <Button asChild variant="outline"><Link href="/my-groups"><Users aria-hidden="true" className="mr-2 h-4 w-4" />My groups</Link></Button>
      <Button asChild><Link href="/create-group"><Plus aria-hidden="true" className="mr-2 h-4 w-4" />Create group</Link></Button>
    </>}>
      <ListSearch filters={filters} categories={groupCategories} label="Search groups" />
      {groups.isPending ? (
        <ListState loading paused={groups.isPaused}>Loading groups...</ListState>
      ) : groups.isError ? (
        <RequestError error={groups.error} message="Couldn't load groups." retry={() => groups.refetch()} />
      ) : <>
        {groups.data.items.length ? <GroupList groups={groups.data.items} memberships={memberships} /> : (
          <ListState>{filters.page > 1 ? "No groups on this page." : filters.query || filters.category ? "No groups match your filters." : "No groups yet."}</ListState>
        )}
        <Pagination filters={filters} hasNext={groups.data.hasNext} />
      </>}
    </CommunityPage>
  );
}