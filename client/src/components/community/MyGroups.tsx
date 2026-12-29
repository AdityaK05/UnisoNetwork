import { Compass, Plus } from "lucide-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { CommunityPage, ListSearch, ListState, Pagination, RequestError, pageSize, useListFilters } from "@/components/community/Community";
import { GroupList } from "@/components/community/GroupList";
import { useMyGroups } from "@/components/community/data";

export default function MyGroups() {
  const filters = useListFilters();
  const memberships = useMyGroups();
  const groups = memberships.data ?? [];
  const categories = Array.from(new Set(groups.map((group) => group.category).filter(Boolean))).sort();
  const query = filters.query.toLowerCase();
  const matches = groups.filter((group) =>
    (!filters.category || group.category === filters.category) &&
    [group.name, group.description, group.category, group.creator_name]
      .filter((field) => field != null).join(" ").toLowerCase().includes(query)
  );
  const visible = matches.slice(filters.offset, filters.offset + pageSize);

  return (
    <CommunityPage title="My groups" actions={<>
      <Button asChild variant="outline"><Link href="/groups"><Compass aria-hidden="true" className="mr-2 h-4 w-4" />Explore groups</Link></Button>
      <Button asChild><Link href="/create-group"><Plus aria-hidden="true" className="mr-2 h-4 w-4" />Create group</Link></Button>
    </>}>
      <ListSearch filters={filters} categories={categories} label="Search my groups" />
      {memberships.isPending ? (
        <ListState loading paused={memberships.isPaused}>Loading your groups...</ListState>
      ) : memberships.isError ? (
        <RequestError error={memberships.error} message="Couldn't load your groups." retry={() => memberships.refetch()} />
      ) : <>
        {visible.length ? <GroupList groups={visible} memberships={memberships} /> : (
          <ListState>{!groups.length ? "You haven't joined any groups yet." : filters.page > 1 ? "No groups on this page." : "No groups match your filters."}</ListState>
        )}
        <Pagination filters={filters} hasNext={filters.offset + pageSize < matches.length} />
      </>}
    </CommunityPage>
  );
}