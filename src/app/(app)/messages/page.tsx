"use client";

import Link from "next/link";
import { Lock, MessagesSquare } from "lucide-react";
import { useAuth } from "@/contexts/auth-provider";
import { useI18n } from "@/i18n/provider";
import {
  isUnread,
  otherMember,
  useConversations,
  type Conversation,
} from "@/lib/dm";
import { relativeTime } from "@/lib/relative-time";
import { useUserMeta } from "@/lib/user-photos";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/cn";

export default function MessagesPage() {
  const { profile } = useAuth();
  const { t } = useI18n();
  const d = t.dm;
  const items = useConversations(profile?.uid);
  // Henüz mesaj yazılmamış (sadece açılmış) konuşmaları gösterme
  const list = (items ?? []).filter((c) => c.lastSender);

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="flex items-center gap-2 text-2xl font-bold">
        <MessagesSquare className="size-6 text-brand" aria-hidden />
        {d.title}
      </h1>
      <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
        <Lock className="size-3.5" aria-hidden />
        {d.privacy}
      </p>

      <div className="mt-6 overflow-hidden rounded-2xl border border-line bg-surface">
        {items === null || !profile ? (
          <p className="p-6 text-sm text-muted">{t.common.loading}</p>
        ) : list.length === 0 ? (
          <p className="p-6 text-center text-sm text-muted">{d.empty}</p>
        ) : (
          <ul className="divide-y divide-line">
            {list.map((c) => (
              <ConversationRow key={c.id} c={c} me={profile.uid} />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function ConversationRow({ c, me }: { c: Conversation; me: string }) {
  const { t, locale } = useI18n();
  const other = otherMember(c, me);
  const meta = useUserMeta(other);
  const unread = isUnread(c, me);
  const name = meta.displayName ?? "…";
  return (
    <li>
      <Link
        href={`/messages/${c.id}`}
        className={cn(
          "flex items-center gap-3 px-4 py-3 transition-colors hover:bg-line/30",
          unread && "bg-brand-soft/40",
        )}
      >
        <Avatar name={name} src={meta.photoURL} className="size-11" />
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2">
            <p
              className={cn(
                "truncate text-sm",
                unread ? "font-bold" : "font-semibold",
              )}
            >
              {name}
            </p>
            <span className="shrink-0 text-xs text-muted">
              {c.lastAt
                ? relativeTime(c.lastAt.toDate(), locale, t.feed.justNow)
                : ""}
            </span>
          </div>
          <p
            className={cn(
              "truncate text-sm",
              unread ? "text-foreground" : "text-muted",
            )}
          >
            {c.lastSender === me && `${t.dm.you}: `}
            {c.lastText}
          </p>
        </div>
        {unread && (
          <span
            className="size-2.5 shrink-0 rounded-full bg-brand"
            aria-label={t.dm.unread}
          />
        )}
      </Link>
    </li>
  );
}
