"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { onSnapshot } from "firebase/firestore";
import { Plus, X } from "lucide-react";
import { useAuth } from "@/contexts/auth-provider";
import { discoverGroupsQuery, joinGroup, toGroup } from "@/lib/groups";
import { authErrorMessage } from "@/lib/auth-errors";
import { useI18n } from "@/i18n/provider";
import type { Group } from "@/lib/types";
import { useMyGroups } from "@/hooks/use-my-groups";
import { GroupCard } from "@/components/groups/group-card";
import { FollowButton } from "@/components/follow-button";
import { CreateGroupForm } from "@/components/groups/create-group-form";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";

export default function GroupsPage() {
  const router = useRouter();
  const { profile } = useAuth();
  const { t } = useI18n();
  const g = t.groups;
  const { groups: myGroups, error: myError } = useMyGroups(profile);
  const mine = useMemo(
    () =>
      myGroups
        ? [...myGroups].sort((a, b) => a.name.localeCompare(b.name))
        : null,
    [myGroups],
  );
  const myIds = useMemo(
    () => new Set((myGroups ?? []).map((g) => g.id)),
    [myGroups],
  );
  const [discover, setDiscover] = useState<Group[] | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [joining, setJoining] = useState<string | null>(null);

  useEffect(() => {
    if (!profile) return;
    const onErr = (err: unknown) => setError(authErrorMessage(err, t));
    const unsubDiscover = onSnapshot(
      discoverGroupsQuery(profile),
      (s) => setDiscover(s.docs.map(toGroup)),
      onErr,
    );
    return () => unsubDiscover();
  }, [profile, t]);

  const notJoined = useMemo(
    () =>
      (discover ?? []).filter(
        (grp) => profile && !myIds.has(grp.id) && !grp.hidden,
      ),
    [discover, profile, myIds],
  );

  async function onJoin(groupId: string) {
    if (!profile) return;
    setJoining(groupId);
    try {
      await joinGroup(profile, groupId);
      router.push(`/groups/${groupId}`);
    } catch (err) {
      setError(authErrorMessage(err, t));
      setJoining(null);
    }
  }

  if (!profile) {
    return <Alert tone="info">{g.profileMissing}</Alert>;
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8">
      <section>
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-2xl font-bold">{g.myGroups}</h1>
          <Button
            onClick={() => setShowCreate((v) => !v)}
            className="h-10 px-4"
          >
            {showCreate ? (
              <X className="size-4" aria-hidden />
            ) : (
              <Plus className="size-4" aria-hidden />
            )}
            {showCreate ? g.cancel : g.newGroup}
          </Button>
        </div>

        {showCreate && (
          <div className="mt-4 rounded-2xl border border-line bg-surface p-5">
            <CreateGroupForm
              profile={profile}
              onDone={() => setShowCreate(false)}
            />
          </div>
        )}

        {(error || Boolean(myError)) && (
          <div className="mt-4">
            <Alert>{error ?? authErrorMessage(myError, t)}</Alert>
          </div>
        )}

        <div className="mt-4 flex flex-col gap-3">
          {mine === null ? (
            <p className="text-sm text-muted">{t.common.loading}</p>
          ) : mine.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line p-6 text-center text-sm text-muted">
              {g.empty}
            </div>
          ) : (
            mine.map((grp) => <GroupCard key={grp.id} group={grp} />)
          )}
        </div>
      </section>

      <section>
        <h2 className="text-xl font-bold">{g.discover}</h2>
        <p className="mt-1 text-sm text-muted">{g.discoverHint}</p>
        <div className="mt-4 flex flex-col gap-3">
          {discover === null ? (
            <p className="text-sm text-muted">{t.common.loading}</p>
          ) : notJoined.length === 0 ? (
            <p className="text-sm text-muted">{g.discoverEmpty}</p>
          ) : (
            notJoined.map((grp) => (
              <GroupCard
                key={grp.id}
                group={grp}
                action={
                  <div className="flex shrink-0 items-center gap-1.5">
                    <FollowButton
                      target={`group:${grp.id}`}
                      className="px-3 py-1 text-xs"
                    />
                    <Button
                      variant="secondary"
                      className="h-8 px-3 text-sm"
                      disabled={joining === grp.id}
                      onClick={() =>
                        grp.joinMode === "approval"
                          ? router.push(`/groups/${grp.id}`)
                          : onJoin(grp.id)
                      }
                    >
                      {joining === grp.id ? g.joining : g.join}
                    </Button>
                  </div>
                }
              />
            ))
          )}
        </div>
      </section>
    </div>
  );
}
