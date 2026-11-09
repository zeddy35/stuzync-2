"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { onSnapshot } from "firebase/firestore";
import {
  CalendarDays,
  Camera,
  ChevronRight,
  Megaphone,
  Users,
} from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { useGroupFeed } from "@/hooks/use-group-feed";
import {
  announcementsQuery,
  toAnnouncement,
  toCampusEvent,
  upcomingEventsQuery,
} from "@/lib/announcements";
import { discoverGroupsQuery, joinGroup, toGroup } from "@/lib/groups";
import { universityName } from "@/lib/edu";
import { relativeTime } from "@/lib/relative-time";
import type {
  Announcement,
  CampusEvent,
  Group,
  UserProfile,
} from "@/lib/types";
import { Avatar } from "@/components/ui/avatar";
import { GroupAvatar } from "@/components/groups/group-avatar";
import { useFollowCounts } from "@/lib/follows";
import { useFeedGroups, useMyGroupIds } from "@/hooks/use-my-groups";
import { OfficialBadge } from "@/components/ui/official-badge";

const card = "rounded-2xl border border-line bg-surface";

/* ------------------------------ Sol: profil kartı ------------------------------ */

export function ProfileCard({
  profile,
  groups,
}: {
  profile: UserProfile;
  groups: Group[] | null;
}) {
  const counts = useFollowCounts(profile.uid, profile.university);
  const { t } = useI18n();
  const h = t.feed.home;
  const sub = [
    profile.department,
    profile.classYear ? t.settings.classYearOption(profile.classYear) : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="flex flex-col gap-2.5">
      <section className={`${card} overflow-hidden`}>
        {/* Kapak şeridi: marka turkuazı, amber sadece ince vurgu */}
        <div className="relative h-12 bg-gradient-to-br from-brand to-brand-dark">
          <span className="absolute inset-x-0 bottom-0 h-1 bg-accent" />
        </div>
        <div className="relative z-10 -mt-7 flex flex-col items-center px-3 pb-3 text-center">
          <Link
            href={`/profile/${profile.uid}`}
            className="rounded-full ring-4 ring-surface"
          >
            <Avatar
              name={profile.displayName}
              src={profile.photoURL ?? null}
              className="size-14 text-base"
            />
          </Link>
          <Link
            href={`/profile/${profile.uid}`}
            className="mt-1.5 text-sm font-semibold hover:underline"
          >
            {profile.displayName}
          </Link>
          {profile.headline && (
            <p className="mt-0.5 text-xs">{profile.headline}</p>
          )}
          {profile.official && (
            <span className="mt-1">
              <OfficialBadge official />
            </span>
          )}
          {sub && <p className="mt-0.5 text-xs text-muted">{sub}</p>}
          <p className="mt-0.5 text-xs text-muted">
            {universityName(profile.university)}
          </p>
          {!profile.photoURL && (
            <Link
              href="/settings"
              className="mt-2 flex items-center gap-1.5 rounded-full border border-brand px-2.5 py-0.5 text-xs font-semibold text-brand hover:bg-brand-soft"
            >
              <Camera className="size-3.5" aria-hidden />
              {h.addPhoto}
            </Link>
          )}
        </div>
        {counts && (
          <Link
            href={`/profile/${profile.uid}`}
            className="flex items-center justify-between border-t border-line px-3 py-2 text-xs hover:bg-line/30"
          >
            <span className="text-muted">{t.follow.followersLabel}</span>
            <span className="font-semibold text-brand">{counts.followers}</span>
          </Link>
        )}
        <Link
          href="/groups"
          className="flex items-center justify-between border-t border-line px-3 py-2 text-xs hover:bg-line/30"
        >
          <span className="text-muted">{h.myGroups}</span>
          <span className="font-semibold text-brand">
            {groups?.length ?? "–"}
          </span>
        </Link>
        <Link
          href="/settings"
          className="block border-t border-line px-3 py-2 text-xs font-semibold hover:bg-line/30"
        >
          {h.editProfile}
        </Link>
      </section>

      {groups && groups.length > 0 && (
        <section className={`${card} p-3`}>
          <p className="px-1 pb-2 text-xs font-semibold text-muted">
            {h.myGroups}
          </p>
          <ul className="flex flex-col">
            {groups.slice(0, 5).map((g) => (
              <li key={g.id}>
                <Link
                  href={`/groups/${g.id}`}
                  className="flex items-center gap-2 rounded-lg px-1 py-1 text-[13px] hover:bg-line/40"
                >
                  <GroupAvatar
                    src={g.photoURL}
                    kind={g.type}
                    className="size-6 rounded-md"
                  />
                  <span className="truncate">{g.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/* ------------------------------ Sağ: keşif kartları ------------------------------ */

const upcoming5 = (groupId: string) => upcomingEventsQuery(groupId, 5);
const latest5 = (groupId: string) => announcementsQuery(groupId, 5);
const soonest = (a: CampusEvent, b: CampusEvent) =>
  a.startsAt.toMillis() - b.startsAt.toMillis();
const newest = (a: Announcement, b: Announcement) =>
  (b.createdAt?.toMillis() ?? Date.now()) -
  (a.createdAt?.toMillis() ?? Date.now());

function SideCard({
  icon: Icon,
  title,
  href,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  href?: string;
  children: React.ReactNode;
}) {
  const { t } = useI18n();
  return (
    <section className={`${card} p-3.5`}>
      <h2 className="flex items-center gap-2 text-sm font-semibold">
        <Icon className="size-4 text-brand" />
        {title}
      </h2>
      <div className="mt-2.5">{children}</div>
      {href && (
        <Link
          href={href}
          className="mt-2.5 flex items-center gap-0.5 text-xs font-semibold text-muted hover:text-brand"
        >
          {t.feed.home.seeAll}
          <ChevronRight className="size-3.5" aria-hidden />
        </Link>
      )}
    </section>
  );
}

export function DiscoverColumn({
  profile,
}: {
  profile: UserProfile;
  /** Kullanılmıyor: üye olunan + takip edilen topluluklar içeride hesaplanır */
  groups?: Group[] | null;
}) {
  const { groups } = useFeedGroups(profile);
  const { ids: myGroupIds } = useMyGroupIds(profile);
  const myIds = new Set(myGroupIds ?? []);
  const router = useRouter();
  const { t, locale } = useI18n();
  const h = t.feed.home;
  const names = useMemo(
    () => Object.fromEntries((groups ?? []).map((g) => [g.id, g.name])),
    [groups],
  );
  const { items: events } = useGroupFeed(
    groups,
    upcoming5,
    toCampusEvent,
    soonest,
  );
  const { items: anns } = useGroupFeed(groups, latest5, toAnnouncement, newest);

  // Öneri: üye olmadığın en yeni gruplar
  const [all, setAll] = useState<Group[] | null>(null);
  const [joining, setJoining] = useState<string | null>(null);
  useEffect(
    () =>
      onSnapshot(
        discoverGroupsQuery(profile),
        (s) => setAll(s.docs.map(toGroup)),
        () => setAll([]),
      ),
    [profile],
  );
  const suggestions = (all ?? [])
    .filter((g) => myGroupIds !== null && !myIds.has(g.id) && !g.hidden)
    .slice(0, 3);

  const day = new Intl.DateTimeFormat(locale, { day: "numeric" });
  const month = new Intl.DateTimeFormat(locale, { month: "short" });
  const time = new Intl.DateTimeFormat(locale, {
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <div className="flex flex-col gap-2.5">
      <SideCard icon={CalendarDays} title={h.upcoming} href="/events">
        {events && events.length > 0 ? (
          <ul className="flex flex-col gap-2.5">
            {events.slice(0, 3).map((e) => {
              const d = e.startsAt.toDate();
              return (
                <li key={`${e.groupId}/${e.id}`} className="flex gap-3">
                  <span className="flex w-10 shrink-0 flex-col items-center rounded-lg border border-line py-1 leading-none">
                    <span className="text-[10px] font-semibold uppercase text-brand">
                      {month.format(d)}
                    </span>
                    <span className="mt-0.5 text-base font-bold">
                      {day.format(d)}
                    </span>
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">
                      {e.title}
                    </span>
                    <span className="block truncate text-xs text-muted">
                      {time.format(d)} · {names[e.groupId] ?? ""}
                    </span>
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-xs text-muted">
            {events === null && groups?.length ? t.common.loading : h.noEvents}{" "}
            {!groups?.length && (
              <Link
                href="/groups"
                className="font-semibold text-brand hover:underline"
              >
                {h.findGroups}
              </Link>
            )}
          </p>
        )}
      </SideCard>

      <SideCard icon={Megaphone} title={h.latest} href="/announcements">
        {anns && anns.length > 0 ? (
          <ul className="flex flex-col gap-2.5">
            {anns.slice(0, 3).map((a) => (
              <li key={`${a.groupId}/${a.id}`}>
                <Link href={`/groups/${a.groupId}`} className="group block">
                  <span className="line-clamp-2 text-sm font-medium group-hover:text-brand">
                    {a.title}
                  </span>
                  <span className="block truncate text-xs text-muted">
                    {names[a.groupId] ?? ""}
                    {a.createdAt &&
                      ` · ${relativeTime(a.createdAt.toDate(), locale, t.feed.justNow)}`}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-muted">
            {anns === null && groups?.length
              ? t.common.loading
              : h.noAnnouncements}
          </p>
        )}
      </SideCard>

      <SideCard icon={Users} title={h.suggested} href="/groups">
        {suggestions.length > 0 ? (
          <ul className="flex flex-col gap-2.5">
            {suggestions.map((g) => (
              <li key={g.id} className="flex items-center gap-2.5">
                <GroupAvatar
                  src={g.photoURL}
                  kind={g.type}
                  className="size-9 rounded-lg"
                />
                <Link href={`/groups/${g.id}`} className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium hover:text-brand">
                    {g.name}
                  </span>
                  <span className="block text-xs text-muted">
                    {t.groups.type[g.type]} ·{" "}
                    {t.groups.members(g.memberCount ?? 0)}
                  </span>
                </Link>
                <button
                  type="button"
                  disabled={joining === g.id || profile.banned}
                  onClick={async () => {
                    // Onaylı topluluklarda sorular sayfada cevaplanır
                    if (g.joinMode === "approval")
                      return router.push(`/groups/${g.id}`);
                    setJoining(g.id);
                    try {
                      await joinGroup(profile, g.id);
                    } finally {
                      setJoining(null);
                    }
                  }}
                  className="rounded-full border border-brand px-3 py-1 text-xs font-semibold text-brand hover:bg-brand-soft disabled:opacity-50"
                >
                  {h.join}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-muted">
            {all === null ? t.common.loading : h.noSuggestions}{" "}
            {all !== null && (
              <Link
                href="/groups"
                className="font-semibold text-brand hover:underline"
              >
                {h.createGroup}
              </Link>
            )}
          </p>
        )}
      </SideCard>
    </div>
  );
}
