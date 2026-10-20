"use client";

import { useConfirm } from "@/components/ui/confirm-dialog";
import { checkAll } from "@/lib/moderation/word-filter";
import { isGroupAdmin } from "@/lib/groups";
import { useEffect, useState, type FormEvent } from "react";
import { onSnapshot } from "firebase/firestore";
import { Plus, X } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { authErrorMessage } from "@/lib/auth-errors";
import {
  createCampusEvent,
  deleteCampusEvent,
  toCampusEvent,
  upcomingEventsQuery,
} from "@/lib/announcements";
import type { CampusEvent, Group, UserProfile } from "@/lib/types";
import { EventCard } from "@/components/feed/event-card";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { TextArea } from "@/components/ui/textarea";
import { Alert } from "@/components/ui/alert";

/** datetime-local için yerel saatle "şimdi" (YYYY-MM-DDTHH:mm) */
function minDateTime() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

export function EventsPanel({
  group,
  profile,
}: {
  group: Group;
  profile: UserProfile;
}) {
  const { t } = useI18n();
  const confirm = useConfirm();
  const e = t.events;
  const isOwner = isGroupAdmin(group, profile.uid);
  const [items, setItems] = useState<CampusEvent[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    title: "",
    description: "",
    location: "",
    startsAt: "",
  });

  useEffect(() => {
    return onSnapshot(
      upcomingEventsQuery(group.id),
      (s) => setItems(s.docs.map(toCampusEvent)),
      (err) => setError(authErrorMessage(err, t)),
    );
  }, [group.id, t]);

  async function onSubmit(ev: FormEvent) {
    ev.preventDefault();
    setError(null);
    const title = form.title.trim();
    if (title.length < 2 || title.length > 120) return setError(e.errTitle);
    if (!checkAll(title, form.description, form.location).ok)
      return setError(t.moderation.blocked);
    const startsAt = new Date(form.startsAt);
    if (!form.startsAt || Number.isNaN(startsAt.getTime()))
      return setError(e.errDate);
    if (startsAt.getTime() < Date.now() - 60 * 60 * 1000)
      return setError(e.errPast);
    setBusy(true);
    try {
      await createCampusEvent(profile, group.id, { ...form, title, startsAt });
      setForm({ title: "", description: "", location: "", startsAt: "" });
      setShowForm(false);
    } catch (err) {
      setError(authErrorMessage(err, t));
    } finally {
      setBusy(false);
    }
  }

  async function onDelete(item: CampusEvent) {
    if (!(await confirm(e.deleteConfirm))) return;
    try {
      await deleteCampusEvent(item);
    } catch (err) {
      setError(authErrorMessage(err, t));
    }
  }

  const set = (k: keyof typeof form) => (v: string) =>
    setForm((f) => ({ ...f, [k]: v }));

  return (
    <div className="flex flex-1 flex-col gap-4 overflow-y-auto py-4">
      {isOwner && (
        <div className="flex justify-end">
          <Button className="h-10 px-4" onClick={() => setShowForm((v) => !v)}>
            {showForm ? (
              <X className="size-4" aria-hidden />
            ) : (
              <Plus className="size-4" aria-hidden />
            )}
            {showForm ? t.groups.cancel : e.new}
          </Button>
        </div>
      )}

      {showForm && (
        <form
          onSubmit={onSubmit}
          className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5"
        >
          <Field
            label={e.titleLabel}
            value={form.title}
            onChange={(x) => set("title")(x.target.value)}
            maxLength={120}
            autoFocus
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label={e.startsAtLabel}
              type="datetime-local"
              min={minDateTime()}
              value={form.startsAt}
              onChange={(x) => set("startsAt")(x.target.value)}
            />
            <Field
              label={e.locationLabel}
              placeholder={e.locationPlaceholder}
              value={form.location}
              onChange={(x) => set("location")(x.target.value)}
              maxLength={200}
            />
          </div>
          <TextArea
            label={e.descriptionLabel}
            value={form.description}
            onChange={(x) => set("description")(x.target.value)}
            maxLength={2000}
            rows={3}
          />
          <Button type="submit" disabled={busy}>
            {busy ? e.creating : e.create}
          </Button>
        </form>
      )}

      {error && <Alert>{error}</Alert>}

      {items === null ? (
        <p className="text-sm text-muted">{t.common.loading}</p>
      ) : items.length === 0 ? (
        <p className="mt-10 text-center text-sm text-muted">{e.empty}</p>
      ) : (
        items.map((item) => (
          <EventCard
            key={item.id}
            event={item}
            profile={profile}
            onError={setError}
            onDelete={isOwner ? () => onDelete(item) : undefined}
          />
        ))
      )}
    </div>
  );
}
