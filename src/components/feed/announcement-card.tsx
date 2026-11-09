"use client";

import { ReportButton } from "@/components/moderation/report-button";
import Link from "next/link";
import { Megaphone, Trash2 } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import type { Announcement } from "@/lib/types";

export function AnnouncementCard({
  item,
  groupName,
  onDelete,
}: {
  item: Announcement;
  /** Akış sayfasında hangi gruptan geldiğini göstermek için */
  groupName?: string;
  onDelete?: () => void;
}) {
  const { t, locale } = useI18n();
  const date = item.createdAt?.toDate();
  const fmt = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <article className="rounded-2xl border border-line bg-surface p-5">
      <div className="flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent-soft">
          <Megaphone className="size-4 text-foreground" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="break-words font-semibold leading-snug">
            {item.title}
          </h3>
          <p className="mt-0.5 text-xs text-muted">
            {groupName && (
              <>
                <Link
                  href={`/groups/${item.groupId}`}
                  className="font-medium text-brand hover:underline"
                >
                  {groupName}
                </Link>
                {" · "}
              </>
            )}
            {item.authorName || t.common.deletedUser}
            {date ? ` · ${fmt.format(date)}` : ""}
          </p>
        </div>
        {onDelete && (
          <button
            type="button"
            onClick={onDelete}
            aria-label={t.announcements.delete}
            className="grid size-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-danger/10 hover:text-danger"
          >
            <Trash2 className="size-4" aria-hidden />
          </button>
        )}
        {!onDelete && (
          <ReportButton
            compact
            target={{
              type: "announcement",
              path: `groups/${item.groupId}/announcements/${item.id}`,
              authorId: item.authorId,
            }}
          />
        )}
      </div>
      {item.body && (
        <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed">
          {item.body}
        </p>
      )}
    </article>
  );
}
