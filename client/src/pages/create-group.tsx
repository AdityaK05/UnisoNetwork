import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Globe, Plus } from "lucide-react";
import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CommunityPage, RequestError } from "@/components/community/Community";
import { groupCategories, postCommunity, refreshGroups, requestStatus } from "@/components/community/data";

export default function CreateGroupPage() {
  const [, navigate] = useLocation();
  const client = useQueryClient();
  const [name, setName] = useState("");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const valid = name.trim() && category && description.trim();
  const create = useMutation({
    mutationFn: () => postCommunity("/api/groups", {
      name: name.trim(), description: description.trim(), category, privacy: "public",
    }),
    onSuccess: () => refreshGroups(client),
  });

  return (
    <CommunityPage title="Create group" actions={
      <Button asChild variant="outline"><Link href="/groups"><ArrowLeft aria-hidden="true" className="mr-2 h-4 w-4" />All groups</Link></Button>
    }>
      <form className="max-w-2xl" onSubmit={(event) => {
        event.preventDefault();
        if (!valid || create.isPending) return;
        create.mutate(undefined, { onSuccess: () => navigate("/groups", { replace: true }) });
      }}>
        <fieldset disabled={create.isPending} className="min-w-0 space-y-5">
          <legend className="flex items-center gap-2 text-sm text-muted-foreground">
            <Globe aria-hidden="true" className="h-4 w-4" /> Public group
          </legend>
          <div className="space-y-2">
            <Label htmlFor="group-name">Group name</Label>
            <Input id="group-name" required maxLength={100} value={name} onChange={(event) => setName(event.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="group-category">Category</Label>
            <select id="group-category" required value={category} onChange={(event) => setCategory(event.target.value)}
              className="block h-10 w-full rounded-md border border-border bg-background px-3 text-sm focus-visible:ring-2 focus-visible:ring-ring">
              <option value="" disabled>Select a category</option>
              {groupCategories.map((option) => <option key={option}>{option}</option>)}
            </select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="group-description">Description</Label>
            <Textarea id="group-description" rows={5} required maxLength={10000} value={description} onChange={(event) => setDescription(event.target.value)} />
          </div>
          {create.isError && <RequestError error={create.error} message={requestStatus(create.error) === 409 ? "That group name is already in use." : "Couldn't create the group. Please try again."} />}
          <Button type="submit" disabled={!valid || create.isPending} className="gap-2 bg-primary text-primary-foreground">
            <Plus aria-hidden="true" className="h-4 w-4" />
            {create.isPaused ? "Waiting for connection..." : create.isPending ? "Creating..." : "Create group"}
          </Button>
        </fieldset>
      </form>
    </CommunityPage>
  );
}
