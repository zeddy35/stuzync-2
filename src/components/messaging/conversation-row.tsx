"use client";

import Link from "next/link";
import { useI18n } from "@/i18n/provider";
import { isUnread, otherMember, type Conversation } from "@/lib/dm";
import { relativeTime } from "@/lib/relative-time";
import { useUserMeta } from "@/lib/user-photos";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/cn";

/** Konuşma listesi satırı. onSelect verilirse sayfa yerine sağ alttaki pencerede açar. */
export function ConversationRow({
  c,
  me,
  compact = false,
  onSelect,
}: {
  c: Conversation;
  me: string;
  compact?: boolean;
  onSelect?: (id: string) => void;
}) {
  const { t, locale } = useI18n();
  const other = otherMember(c, me);
  const meta = useUserMeta(other);
  const unread = isUnread(c, me);
  const name = meta.displayName ?? "…";
  const cls = cn(
    "flex w-full items-center gap-3 text-left transition-colors hover:bg-line/30",
    compact ? "px-3 py-2" : "px-4 py-3",
    unread && "bg-brand-soft/40",
  );
  const body = (
    <>
      <Avatar
        name={name}
        src={meta.photoURL}
        className={compact ? "size-9 text-[10px]" : "size-11"}
      />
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
          <span className="shrink-0 text-[11px] text-muted">
            {c.lastAt
              ? relativeTime(c.lastAt.toDate(), locale, t.feed.justNow)
              : ""}
          </span>
        </div>
        <p
          className={cn(
            "truncate",
            compact ? "text-xs" : "text-sm",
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
    </>
  );
  return (
    <li>
      {onSelect ? (
        <button type="button" onClick={() => onSelect(c.id)} className={cls}>
          {body}
        </button>
      ) : (
        <Link href={`/messages/${c.id}`} className={cls}>
          {body}
        </Link>
      )}
    </li>
  );
}
