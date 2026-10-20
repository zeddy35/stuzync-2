"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { doc, onSnapshot } from "firebase/firestore";
import {
  ArrowLeft,
  CalendarDays,
  FileText,
  LogOut,
  Megaphone,
  MessageSquare,
  UsersRound,
} from "lucide-react";
import { useAuth } from "@/contexts/auth-provider";
import { firestore } from "@/lib/firebase/client";
import { isGroupAdmin, joinGroup, leaveGroup } from "@/lib/groups";
import { authErrorMessage } from "@/lib/auth-errors";
import { useI18n } from "@/i18n/provider";
import type { Group } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { ChatPanel } from "@/components/groups/chat-panel";
import { FollowButton } from "@/components/follow-button";
import { useFollow, useFollowCounts } from "@/lib/follows";
import { GroupAvatar } from "@/components/groups/group-avatar";
import { MembersPanel } from "@/components/groups/members-panel";
import { FilesPanel } from "@/components/groups/files-panel";
import { AnnouncementsPanel } from "@/components/groups/announcements-panel";
import { EventsPanel } from "@/components/groups/events-panel";
import { Alert } from "@/components/ui/alert";
import { cn } from "@/lib/cn";

type Tab = "messages" | "announcements" | "events" | "files" | "members";
const TABS: { key: Tab; icon: React.ComponentType<{ className?: string }> }[] =
  [
    { key: "messages", icon: MessageSquare },
    { key: "announcements", icon: Megaphone },
    { key: "events", icon: CalendarDays },
    { key: "files", icon: FileText },
    { key: "members", icon: UsersRound },
  ];

export default function GroupPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { profile } = useAuth();
  const { t } = useI18n();
  const c = t.groups.chat;
  const [group, setGroup] = useState<Group | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<Tab>("messages");

  const { following } = useFollow();
  const followsGroup = following.has(`group:${id}`);
  const groupCounts = useFollowCounts(`group:${id}`, profile?.university);
  const isMember = Boolean(
    group && profile && group.memberIds.includes(profile.uid),
  );

  // Grup belgesi (gerçek zamanlı: üyeler ve yöneticiler anında güncellenir)
  useEffect(
    () =>
      onSnapshot(
        doc(firestore(), "groups", id),
        (snap) =>
          setGroup(
            snap.exists()
              ? { id: snap.id, ...(snap.data() as Omit<Group, "id">) }
              : null,
          ),
        () => setGroup(null),
      ),
    [id],
  );

  async function onJoin() {
    if (!profile) return;
    setBusy(true);
    try {
      await joinGroup(profile, id);
    } catch (err) {
      setError(authErrorMessage(err, t));
    } finally {
      setBusy(false);
    }
  }

  async function onLeave() {
    if (!profile || !confirm(c.leaveConfirm)) return;
    setBusy(true);
    try {
      await leaveGroup(profile, id);
      router.push("/groups");
    } catch (err) {
      setError(authErrorMessage(err, t));
      setBusy(false);
    }
  }

  if (group === undefined)
    return <p className="text-sm text-muted">{t.common.loading}</p>;

  if (group === null) {
    return (
      <div className="mx-auto flex max-w-3xl flex-col items-start gap-4">
        <Alert>{c.notFound}</Alert>
        <Link
          href="/groups"
          className="text-sm font-semibold text-brand hover:underline"
        >
          {c.back}
        </Link>
      </div>
    );
  }

  const myRole =
    profile && group.ownerId === profile.uid
      ? t.groups.roles.founder
      : profile && isGroupAdmin(group, profile.uid)
        ? t.groups.roles.admin
        : null;

  return (
    // Kompakt kart: başlık, sekmeler ve içerik tek kartta, okunaklı genişlikte.
    <div className="mx-auto flex h-[calc(100dvh-11rem)] max-w-4xl flex-col overflow-hidden rounded-2xl border border-line bg-surface md:h-[calc(100dvh-8rem)]">
      <div className="flex items-center gap-2.5 border-b border-line px-3 py-2.5 sm:px-4">
        <Link
          href="/groups"
          className="grid size-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-line/40 hover:text-foreground"
          aria-label={c.back}
        >
          <ArrowLeft className="size-4" />
        </Link>
        <GroupAvatar
          src={group.photoURL}
          kind={group.type}
          className="size-10"
        />
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-base font-bold leading-tight">
            {group.name}
          </h1>
          <p className="text-xs text-muted">
            {t.groups.type[group.type]} ·{" "}
            {t.groups.members(group.memberIds.length)}
            {groupCounts
              ? ` · ${t.follow.followers(groupCounts.followers)}`
              : ""}
            {myRole && ` · ${myRole}`}
          </p>
          {group.description && (
            <p className="hidden truncate text-xs text-muted sm:block">
              {group.description}
            </p>
          )}
        </div>
        {isMember && group.ownerId !== profile?.uid && (
          <Button
            variant="ghost"
            className="h-8 px-2.5 text-xs"
            onClick={onLeave}
            disabled={busy}
          >
            <LogOut className="size-4" aria-hidden />
            <span className="sr-only sm:not-sr-only">{c.leave}</span>
          </Button>
        )}
      </div>

      {error && (
        <div className="px-4 pt-3">
          <Alert>{error}</Alert>
        </div>
      )}

      {(!isMember || !profile) && !followsGroup ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
          <p className="max-w-sm text-sm text-muted">{c.joinToSee}</p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button onClick={onJoin} disabled={busy} className="h-9 px-4">
              {busy ? t.groups.joining : c.joinGroup}
            </Button>
            <FollowButton target={`group:${group.id}`} />
          </div>
          <p className="max-w-sm text-xs text-muted">{t.follow.groupHint}</p>
        </div>
      ) : !isMember || !profile ? (
        // Takipçi: üye olmadan sadece duyuru ve etkinlikleri görür
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-brand-soft/40 px-3 py-2 text-xs sm:px-4">
            <span className="text-muted">{t.follow.followerView}</span>
            <div className="flex items-center gap-2">
              <FollowButton
                target={`group:${group.id}`}
                className="px-3 py-1 text-xs"
              />
              <Button
                onClick={onJoin}
                disabled={busy}
                className="h-8 px-3 text-xs"
              >
                {busy ? t.groups.joining : c.joinGroup}
              </Button>
            </div>
          </div>
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-background/60 px-3 sm:px-4">
            {profile && (
              <>
                <AnnouncementsPanel group={group} profile={profile} />
                <EventsPanel group={group} profile={profile} />
              </>
            )}
          </div>
        </>
      ) : (
        <>
          <div
            role="tablist"
            className="flex gap-1 overflow-x-auto border-b border-line px-2 sm:px-3"
          >
            {TABS.map(({ key, icon: Icon }) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tab === key}
                onClick={() => setTab(key)}
                className={cn(
                  "-mb-px flex items-center gap-1.5 whitespace-nowrap border-b-2 px-2.5 py-2.5 text-sm font-medium outline-none transition-colors focus-visible:bg-brand-soft",
                  tab === key
                    ? "border-brand text-brand"
                    : "border-transparent text-muted hover:text-foreground",
                )}
              >
                <Icon className="size-4" aria-hidden />
                {t.groups.tabs[key]}
              </button>
            ))}
          </div>

          <div className="flex min-h-0 flex-1 flex-col bg-background/60 px-3 sm:px-4">
            {tab === "messages" ? (
              <ChatPanel group={group} profile={profile} />
            ) : tab === "announcements" ? (
              <AnnouncementsPanel group={group} profile={profile} />
            ) : tab === "events" ? (
              <EventsPanel group={group} profile={profile} />
            ) : tab === "files" ? (
              <FilesPanel groupId={id} profile={profile} />
            ) : (
              <MembersPanel group={group} profile={profile} />
            )}
          </div>
        </>
      )}
    </div>
  );
}
