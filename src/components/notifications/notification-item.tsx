"use client";

import Link from "next/link";
import {
  AtSign,
  Bell,
  CalendarDays,
  CornerDownRight,
  DoorClosed,
  DoorOpen,
  Heart,
  Megaphone,
  MessageCircle,
  MessagesSquare,
  PartyPopper,
  ShieldCheck,
  UserPlus,
  X,
} from "lucide-react";
import { useI18n } from "@/i18n/provider";
import {
  markRead,
  removeNotification,
  type AppNotification,
} from "@/lib/notifications";
import { relativeTime } from "@/lib/relative-time";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/cn";

const ICON = {
  like: Heart,
  comment: MessageCircle,
  announcement: Megaphone,
  event: CalendarDays,
  group_admin: ShieldCheck,
  dm: MessagesSquare,
  mention: AtSign,
  reply: CornerDownRight,
  follow: UserPlus,
  join_request: DoorOpen,
  join_approved: PartyPopper,
  join_rejected: DoorClosed,
} as const;

export function useNotificationTitle() {
  const { t } = useI18n();
  const n = t.notifications;
  return (x: AppNotification) =>
    x.type === "like"
      ? n.like(x.actorName)
      : x.type === "comment"
        ? n.comment(x.actorName)
        : x.type === "announcement"
          ? n.announcement(x.groupName ?? "")
          : x.type === "event"
            ? n.event(x.groupName ?? "")
            : x.type === "dm"
              ? n.dm(x.actorName)
              : x.type === "mention"
                ? n.mention(x.actorName)
                : x.type === "reply"
                  ? n.reply(x.actorName)
                  : x.type === "follow"
                    ? n.follow(x.actorName, x.text === "connection")
                    : x.type === "join_request"
                      ? n.joinRequest(x.actorName, x.groupName ?? "")
                      : x.type === "join_approved"
                        ? n.joinApproved(x.groupName ?? "")
                        : x.type === "join_rejected"
                          ? n.joinRejected(x.groupName ?? "")
                          : n.groupAdmin(x.groupName ?? "");
}

/** Tek bildirim satırı. compact: açılır penceredeki sıkı görünüm. */
export function NotificationItem({
  x,
  uid,
  compact = false,
  onNavigate,
}: {
  x: AppNotification;
  uid: string;
  compact?: boolean;
  onNavigate?: () => void;
}) {
  const { t, locale } = useI18n();
  const title = useNotificationTitle();
  const Icon = ICON[x.type] ?? Bell;
  return (
    <li
      className={cn(
        "group relative flex gap-3",
        compact ? "px-3 py-2.5" : "p-4",
        !x.read && "bg-brand-soft/50",
      )}
    >
      <span className="relative shrink-0">
        <Avatar
          name={x.actorName || "?"}
          uid={x.actorId}
          className={compact ? "size-9 text-[10px]" : "size-10 text-xs"}
        />
        <span className="absolute -bottom-1 -right-1 grid size-5 place-items-center rounded-full bg-surface ring-2 ring-surface">
          <Icon className="size-3.5 text-brand" aria-hidden />
        </span>
      </span>
      <Link
        href={x.link}
        onClick={() => {
          if (!x.read) void markRead(uid, x.id);
          onNavigate?.();
        }}
        className="min-w-0 flex-1"
      >
        <p className={cn("text-sm", compact && "leading-snug")}>
          <span className={cn(!x.read && "font-semibold")}>{title(x)}</span>
        </p>
        {x.text && x.type !== "follow" && (
          <p
            className={cn(
              "mt-0.5 text-muted",
              compact ? "line-clamp-1 text-xs" : "line-clamp-2 text-sm",
            )}
          >
            {x.text}
          </p>
        )}
        <p className="mt-0.5 text-xs text-muted">
          {x.createdAt
            ? relativeTime(x.createdAt.toDate(), locale, t.feed.justNow)
            : ""}
        </p>
      </Link>
      {!x.read && (
        <span
          className="mt-2 size-2 shrink-0 rounded-full bg-brand"
          aria-hidden
        />
      )}
      {!compact && (
        <button
          type="button"
          aria-label={t.notifications.remove}
          onClick={() => void removeNotification(uid, x.id)}
          className="grid size-7 shrink-0 place-items-center rounded-lg text-muted opacity-0 transition-opacity hover:bg-line/40 focus:opacity-100 group-hover:opacity-100"
        >
          <X className="size-4" aria-hidden />
        </button>
      )}
    </li>
  );
}
