"use client";

import Link from "next/link";
import { useEffect } from "react";
import {
  AtSign,
  Bell,
  CalendarDays,
  Heart,
  Megaphone,
  MessageCircle,
  MessagesSquare,
  ShieldCheck,
  X,
} from "lucide-react";
import { useAuth } from "@/contexts/auth-provider";
import { useI18n } from "@/i18n/provider";
import {
  markAllRead,
  markRead,
  removeNotification,
  useNotifications,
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
} as const;

export default function NotificationsPage() {
  const { profile } = useAuth();
  const { t, locale } = useI18n();
  const n = t.notifications;
  const { items } = useNotifications(profile?.uid);

  // Sayfa açılınca birkaç saniye sonra hepsini okundu yap (yeni olanlar önce vurgulu görünsün)
  useEffect(() => {
    if (!profile || !items?.some((x) => !x.read)) return;
    const id = setTimeout(() => void markAllRead(profile.uid, items), 2500);
    return () => clearTimeout(id);
  }, [profile, items]);

  const title = (x: AppNotification) =>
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
                : n.groupAdmin(x.groupName ?? "");

  return (
    <div className="mx-auto max-w-2xl">
      <div className="flex items-center justify-between gap-3">
        <h1 className="flex items-center gap-2 text-2xl font-bold">
          <Bell className="size-6 text-brand" aria-hidden />
          {n.title}
        </h1>
        {profile && items?.some((x) => !x.read) && (
          <button
            type="button"
            onClick={() => markAllRead(profile.uid, items)}
            className="text-sm font-medium text-brand hover:underline"
          >
            {n.markAll}
          </button>
        )}
      </div>

      <div className="mt-6 overflow-hidden rounded-2xl border border-line bg-surface">
        {items === null ? (
          <p className="p-6 text-sm text-muted">{t.common.loading}</p>
        ) : items.length === 0 ? (
          <p className="p-8 text-center text-sm text-muted">{n.empty}</p>
        ) : (
          <ul className="divide-y divide-line">
            {items.map((x) => {
              const Icon = ICON[x.type] ?? Bell;
              return (
                <li
                  key={x.id}
                  className={cn(
                    "group relative flex gap-3 p-4",
                    !x.read && "bg-brand-soft/50",
                  )}
                >
                  <span className="relative shrink-0">
                    <Avatar
                      name={x.actorName || "?"}
                      uid={x.actorId}
                      className="size-10 text-xs"
                    />
                    <span className="absolute -bottom-1 -right-1 grid size-5 place-items-center rounded-full bg-surface ring-2 ring-surface">
                      <Icon className="size-3.5 text-brand" aria-hidden />
                    </span>
                  </span>
                  <Link
                    href={x.link}
                    onClick={() =>
                      profile && !x.read && markRead(profile.uid, x.id)
                    }
                    className="min-w-0 flex-1"
                  >
                    <p className="text-sm">
                      <span className={cn(!x.read && "font-semibold")}>
                        {title(x)}
                      </span>
                    </p>
                    {x.text && (
                      <p className="mt-0.5 line-clamp-2 text-sm text-muted">
                        {x.text}
                      </p>
                    )}
                    <p className="mt-1 text-xs text-muted">
                      {x.createdAt
                        ? relativeTime(
                            x.createdAt.toDate(),
                            locale,
                            t.feed.justNow,
                          )
                        : ""}
                    </p>
                  </Link>
                  {!x.read && (
                    <span
                      className="mt-2 size-2 shrink-0 rounded-full bg-brand"
                      aria-hidden
                    />
                  )}
                  <button
                    type="button"
                    aria-label={n.remove}
                    onClick={() =>
                      profile && removeNotification(profile.uid, x.id)
                    }
                    className="grid size-7 shrink-0 place-items-center rounded-lg text-muted opacity-0 transition-opacity hover:bg-line/40 focus:opacity-100 group-hover:opacity-100"
                  >
                    <X className="size-4" aria-hidden />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
