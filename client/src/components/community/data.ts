import { useQuery, type QueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/AuthContext";
import { ApiError, apiRequest } from "@/lib/queryClient";

export type CommunityGroup = {
  id: number | string;
  name: string;
  description: string;
  category: string;
  creator_name: string | null;
  created_by?: number | null;
  created_at: string;
  member_count: number | string;
  privacy: string;
};

export const groupCategories = [
  "Academic", "Art", "Business", "Coding", "Creative", "Design", "Entertainment",
  "Fitness", "Health", "Innovation", "Movies", "Music", "Nature", "Plants", "Study", "Tech",
];

export const pageSize = 25;
export const maxOffset = 1000000;
export const queryLimit = 200;
export const filterLimit = 50;

export function searchText(value: string | null, limit: number) {
  return (value ?? "").replaceAll("\0", "").trim().slice(0, limit).trimEnd();
}

export async function postCommunity(url: string, data?: unknown) {
  const response = await apiRequest("POST", url, data);
  const result = await response.json();
  const confirmed = data === undefined ? result?.success === true : Number.isSafeInteger(result?.id) && result.id > 0;
  if (!confirmed) throw new Error("Could not confirm the change. Refresh before retrying.");
}

export async function deleteCommunity(url: string) {
  const response = await apiRequest("DELETE", url);
  const result = await response.json();
  if (result?.success !== true) throw new Error("Could not confirm deletion. Refresh before retrying.");
}

async function getList<Item>(url: string): Promise<Item[]> {
  const response = await apiRequest("GET", url);
  const items: unknown = await response.json();
  if (!Array.isArray(items)) throw new Error("Expected a list");
  return items;
}

type ListOptions = {
  offset: number;
  query?: string;
  category?: string;
  filterKey?: "category" | "event_type" | "domain";
  enabled?: boolean;
};

export function useCommunityList<Item>(resource: string, {
  offset, query, category, filterKey = "category", enabled = true,
}: ListOptions) {
  const { user } = useAuth();
  const params = new URLSearchParams({ limit: String(pageSize + 1), offset: String(offset) });
  if (query) params.set("q", query);
  if (category) params.set(filterKey, category);
  const search = params.toString();
  return useQuery({
    queryKey: [resource, user?.id, search],
    enabled: !!user && enabled,
    staleTime: 0,
    queryFn: () => getList<Item>(`${resource}?${search}`),
    select: (items) => ({
      items: items.slice(0, pageSize),
      hasNext: items.length > pageSize && offset + pageSize <= maxOffset,
    }),
  });
}

export function useMyGroups() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["/api/groups/my", user?.id],
    enabled: !!user,
    staleTime: 0,
    queryFn: async () => {
      const groups = await getList<CommunityGroup>("/api/groups/my");
      if (groups.length !== pageSize) return groups;
      const byId = new Map(groups.map((group) => [group.id, group]));
      for (let offset = pageSize; offset <= maxOffset; offset += 100) {
        const batch = await getList<CommunityGroup>(`/api/groups/my?limit=100&offset=${offset}`);
        const previous = byId.size;
        batch.forEach((group) => byId.set(group.id, group));
        if (batch.length < 100 || previous === byId.size) break;
      }
      return Array.from(byId.values());
    },
  });
}

export function refreshGroups(client: QueryClient) {
  return Promise.all(["/api/groups", "/api/groups/my"].map((resource) =>
    client.invalidateQueries({ queryKey: [resource] })
  ));
}

export function requestStatus(error: unknown) {
  return error instanceof ApiError ? error.status : undefined;
}