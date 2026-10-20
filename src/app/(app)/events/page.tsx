"use client";

import { useMemo, useState } from "react";
import { useAuth } from "@/contexts/auth-provider";
import { useI18n } from "@/i18n/provider";
import { useFeedGroups } from "@/hooks/use-my-groups";
import { useGroupFeed } from "@/hooks/use-group-feed";
import { toCampusEvent, upcomingEventsQuery } from "@/lib/announcements";
import { authErrorMessage } from "@/lib/auth-errors";
import type { CampusEvent } from "@/lib/types";
import { EventCard } from "@/components/feed/event-card";
import { Alert } from "@/components/ui/alert";

const upcoming20 = (groupId: string) => upcomingEventsQuery(groupId, 20);
const soonestFirst = (a: CampusEvent, b: CampusEvent) =>
  a.startsAt.toMillis() - b.startsAt.toMillis();

export default function EventsPage() {
  const { profile } = useAuth();
  const { t } = useI18n();
  const e = t.events;
  const { groups, error: groupsError } = useFeedGroups(profile);
  const { items, error } = useGroupFeed(
    groups,
    upcoming20,
    toCampusEvent,
    soonestFirst,
  );
  const names = useMemo(
    () => Object.fromEntries((groups ?? []).map((g) => [g.id, g.name])),
    [groups],
  );
  const [actionError, setActionError] = useState<string | null>(null);

  const err = groupsError ?? error;

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-2xl font-bold">{e.title}</h1>
      <p className="mt-1 text-sm text-muted">{e.feedHint}</p>

      <div className="mt-6 flex flex-col gap-3">
        {err ? <Alert>{authErrorMessage(err, t)}</Alert> : null}
        {actionError && <Alert>{actionError}</Alert>}
        {!profile ? null : groups && groups.length === 0 ? (
          <p className="text-sm text-muted">{e.noGroups}</p>
        ) : items === null ? (
          <p className="text-sm text-muted">{t.common.loading}</p>
        ) : items.length === 0 ? (
          <p className="text-sm text-muted">{e.empty}</p>
        ) : (
          items.map((item) => (
            <EventCard
              key={`${item.groupId}/${item.id}`}
              event={item}
              profile={profile}
              groupName={names[item.groupId]}
              onError={setActionError}
            />
          ))
        )}
      </div>
    </div>
  );
}
