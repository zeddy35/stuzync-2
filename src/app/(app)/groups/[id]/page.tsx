"use client";

import { useConfirm } from "@/components/ui/confirm-dialog";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { doc, onSnapshot } from "firebase/firestore";
import {
  ArrowLeft,
  CalendarDays,
  FileText,
  LogOut,
  Megaphone,
  MessageSquare,
  Share2,
  UsersRound,
} from "lucide-react";
import { useAuth } from "@/contexts/auth-provider";
import { firestore } from "@/lib/firebase/client";
import {
  groupInviteUrl,
  isGroupAdmin,
  leaveGroup,
  memberRef,
} from "@/lib/groups";
import { authErrorMessage } from "@/lib/auth-errors";
import { useI18n } from "@/i18n/provider";
import type { Group } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { ChatPanel } from "@/components/groups/chat-panel";
import { JoinAction } from "@/components/groups/join-action";
import { FollowButton } from "@/components/follow-button";
import { useFollow, useFollowCounts } from "@/lib/follows";
import { GroupAvatar } from "@/components/groups/group-avatar";
import { MembersPanel } from "@/components/groups/members-panel";
import { GroupModeration } from "@/components/groups/group-moderation";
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
  const confirm = useConfirm();
  const [group, setGroup] = useState<Group | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const searchParams = useSearchParams();
  const [tab, setTab] = useState<Tab>(
    searchParams.get("tab") === "members" ? "members" : "messages",
  );
  const [shared, setShared] = useState(false);

  const { following } = useFollow();
  const followsGroup = following.has(`group:${id}`);
  const groupCounts = useFollowCounts(`group:${id}`, profile?.university);
  // Üyelik: groups/{id}/members/{uid} belgesi (gerçek zamanlı)
  const [membership, setMembership] = useState<boolean | null>(null);
  const isMember = membership === true;
  useEffect(() => {
    if (!profile) return;
    return onSnapshot(
      memberRef(id, profile.uid),
      (s) => setMembership(s.exists()),
      () => setMembership(false),
    );
  }, [id, profile]);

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

  async function onLeave() {
    if (
      !profile ||
      !(await confirm({ message: c.leaveConfirm, confirmLabel: c.leave }))
    )
      return;
    setBusy(true);
    try {
      await leaveGroup(profile, id);
      router.push("/groups");
    } catch (err) {
      setError(authErrorMessage(err, t));
      setBusy(false);
    }
  }

  if (group === undefined || (profile && membership === null))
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

  const canManage = !!profile && isGroupAdmin(group, profile.uid);
  // Üyeler sekmesi sadece kurucu ve yöneticilere açık
  const activeTab: Tab = tab === "members" && !canManage ? "messages" : tab;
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
            {t.groups.members(group.memberCount ?? 0)}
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
        {isMember && (
          <Button
            variant="ghost"
            className="h-8 px-2.5 text-xs"
            onClick={async () => {
              const url = groupInviteUrl(group.id);
              try {
                if (navigator.share)
                  await navigator.share({ title: group.name, url });
                else {
                  await navigator.clipboard.writeText(url);
                  setShared(true);
                  setTimeout(() => setShared(false), 2000);
                }
              } catch {
                // Paylaşım iptal edildi
              }
            }}
          >
            <Share2 className="size-4" aria-hidden />
            <span className="sr-only sm:not-sr-only">
              {shared ? t.groups.manage.copied : t.groups.manage.share}
            </span>
          </Button>
        )}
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
        <GroupModeration group={group} onError={setError} />
      </div>

      {group.hidden && (
        <div className="px-4 pt-3">
          <Alert tone="info">{t.moderation.panel.hiddenGroup}</Alert>
        </div>
      )}

      {error && (
        <div className="px-4 pt-3">
          <Alert>{error}</Alert>
        </div>
      )}

      {(!isMember || !profile) && !followsGroup ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
          <p className="max-w-sm text-sm text-muted">{c.joinToSee}</p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {profile && <JoinAction group={group} profile={profile} />}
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
              {profile && (
                <JoinAction group={group} profile={profile} compact />
              )}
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
            {TABS.filter((x) => x.key !== "members" || canManage).map(
              ({ key, icon: Icon }) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === key}
                  onClick={() => setTab(key)}
                  className={cn(
                    "-mb-px flex items-center gap-1.5 whitespace-nowrap border-b-2 px-2.5 py-2.5 text-sm font-medium outline-none transition-colors focus-visible:bg-brand-soft",
                    activeTab === key
                      ? "border-brand text-brand"
                      : "border-transparent text-muted hover:text-foreground",
                  )}
                >
                  <Icon className="size-4" aria-hidden />
                  {t.groups.tabs[key]}
                </button>
              ),
            )}
          </div>

          <div className="flex min-h-0 flex-1 flex-col bg-background/60 px-3 sm:px-4">
            {activeTab === "messages" ? (
              <ChatPanel group={group} profile={profile} />
            ) : activeTab === "announcements" ? (
              <AnnouncementsPanel group={group} profile={profile} />
            ) : activeTab === "events" ? (
              <EventsPanel group={group} profile={profile} />
            ) : activeTab === "files" ? (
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
