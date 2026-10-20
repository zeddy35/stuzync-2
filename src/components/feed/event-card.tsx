"use client";

import { ReportButton } from "@/components/moderation/report-button";
import { useState } from "react";
import Link from "next/link";
import { MapPin, Trash2, Users } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { setAttendance } from "@/lib/announcements";
import { authErrorMessage } from "@/lib/auth-errors";
import type { CampusEvent, UserProfile } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

export function EventCard({
  event,
  profile,
  groupName,
  onDelete,
  onError,
}: {
  event: CampusEvent;
  profile: UserProfile;
  groupName?: string;
  onDelete?: () => void;
  onError?: (msg: string) => void;
}) {
  const { t, locale } = useI18n();
  const e = t.events;
  const [busy, setBusy] = useState(false);
  const going = event.attendeeIds.includes(profile.uid);
  const start = event.startsAt.toDate();

  const month = new Intl.DateTimeFormat(locale, { month: "short" }).format(
    start,
  );
  const day = start.getDate();
  const when = new Intl.DateTimeFormat(locale, {
    weekday: "long",
    hour: "2-digit",
    minute: "2-digit",
  }).format(start);

  async function toggle() {
    setBusy(true);
    try {
      await setAttendance(profile, event, !going);
    } catch (err) {
      onError?.(authErrorMessage(err, t));
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="flex gap-4 rounded-2xl border border-line bg-surface p-5">
      <div className="flex w-14 shrink-0 flex-col items-center justify-center self-start rounded-xl bg-brand-soft py-2 text-brand">
        <span className="text-xs font-semibold uppercase">{month}</span>
        <span className="font-display text-2xl font-bold leading-none">
          {day}
        </span>
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-start gap-2">
          <h3 className="min-w-0 flex-1 break-words font-semibold leading-snug">
            {event.title}
          </h3>
          {onDelete && (
            <button
              type="button"
              onClick={onDelete}
              aria-label={e.delete}
              className="grid size-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-danger/10 hover:text-danger"
            >
              <Trash2 className="size-4" aria-hidden />
            </button>
          )}
          {!onDelete && (
            <ReportButton
              compact
              target={{
                type: "event",
                path: `groups/${event.groupId}/events/${event.id}`,
                authorId: event.createdBy,
              }}
            />
          )}
        </div>
        <p className="mt-0.5 text-xs capitalize text-muted">{when}</p>
        {groupName && (
          <Link
            href={`/groups/${event.groupId}`}
            className="mt-0.5 inline-block text-xs font-medium text-brand hover:underline"
          >
            {groupName}
          </Link>
        )}
        {event.location && (
          <p className="mt-2 flex items-center gap-1.5 text-sm text-muted">
            <MapPin className="size-4 shrink-0" aria-hidden />
            <span className="truncate">{event.location}</span>
          </p>
        )}
        {event.description && (
          <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed">
            {event.description}
          </p>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button
            variant={going ? "secondary" : "primary"}
            className={cn("h-9 px-4", going && "border-brand text-brand")}
            onClick={toggle}
            disabled={busy}
          >
            {going ? e.youAreGoing : e.going}
          </Button>
          <span className="flex items-center gap-1.5 text-xs text-muted">
            <Users className="size-4" aria-hidden />
            {e.attendees(event.attendeeIds.length)}
          </span>
        </div>
      </div>
    </article>
  );
}
