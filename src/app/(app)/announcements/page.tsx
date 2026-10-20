"use client";

import { useEffect, useMemo, useRef } from "react";
import { useAuth } from "@/contexts/auth-provider";
import { useI18n } from "@/i18n/provider";
import { useFeedGroups } from "@/hooks/use-my-groups";
import { useGroupFeed } from "@/hooks/use-group-feed";
import {
  announcementsQuery,
  logAnnouncementsViewed,
  toAnnouncement,
} from "@/lib/announcements";
import { authErrorMessage } from "@/lib/auth-errors";
import type { Announcement } from "@/lib/types";
import { AnnouncementCard } from "@/components/feed/announcement-card";
import { Alert } from "@/components/ui/alert";

const latest10 = (groupId: string) => announcementsQuery(groupId, 10);
const newestFirst = (a: Announcement, b: Announcement) =>
  (b.createdAt?.toMillis() ?? Date.now()) -
  (a.createdAt?.toMillis() ?? Date.now());

export default function AnnouncementsPage() {
  const { profile } = useAuth();
  const { t } = useI18n();
  const a = t.announcements;
  const { groups, error: groupsError } = useFeedGroups(profile);
  const { items, error } = useGroupFeed(
    groups,
    latest10,
    toAnnouncement,
    newestFirst,
  );
  const names = useMemo(
    () => Object.fromEntries((groups ?? []).map((g) => [g.id, g.name])),
    [groups],
  );
  const logged = useRef(false);

  useEffect(() => {
    if (!profile || logged.current) return;
    logged.current = true;
    logAnnouncementsViewed(profile);
  }, [profile]);

  const err = groupsError ?? error;

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-2xl font-bold">{a.title}</h1>
      <p className="mt-1 text-sm text-muted">{a.feedHint}</p>

      <div className="mt-6 flex flex-col gap-3">
        {err ? <Alert>{authErrorMessage(err, t)}</Alert> : null}
        {groups && groups.length === 0 ? (
          <p className="text-sm text-muted">{a.noGroups}</p>
        ) : items === null ? (
          <p className="text-sm text-muted">{t.common.loading}</p>
        ) : items.length === 0 ? (
          <p className="text-sm text-muted">{a.empty}</p>
        ) : (
          items.map((item) => (
            <AnnouncementCard
              key={`${item.groupId}/${item.id}`}
              item={item}
              groupName={names[item.groupId]}
            />
          ))
        )}
      </div>
    </div>
  );
}
