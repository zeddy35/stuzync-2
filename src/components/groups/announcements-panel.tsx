"use client";

import { useConfirm } from "@/components/ui/confirm-dialog";
import { checkAll } from "@/lib/moderation/word-filter";
import { isGroupAdmin } from "@/lib/groups";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { onSnapshot } from "firebase/firestore";
import { Plus, X } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { authErrorMessage } from "@/lib/auth-errors";
import {
  announcementsQuery,
  createAnnouncement,
  deleteAnnouncement,
  logAnnouncementsViewed,
  toAnnouncement,
} from "@/lib/announcements";
import type { Announcement, Group, UserProfile } from "@/lib/types";
import { AnnouncementCard } from "@/components/feed/announcement-card";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { TextArea } from "@/components/ui/textarea";
import { Alert } from "@/components/ui/alert";

export function AnnouncementsPanel({
  group,
  profile,
}: {
  group: Group;
  profile: UserProfile;
}) {
  const { t } = useI18n();
  const confirm = useConfirm();
  const a = t.announcements;
  const isOwner = isGroupAdmin(group, profile.uid);
  const [items, setItems] = useState<Announcement[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const logged = useRef(false);

  useEffect(() => {
    return onSnapshot(
      announcementsQuery(group.id),
      (s) => setItems(s.docs.map(toAnnouncement)),
      (err) => setError(authErrorMessage(err, t)),
    );
  }, [group.id, t]);

  useEffect(() => {
    if (logged.current) return;
    logged.current = true;
    logAnnouncementsViewed(profile, group.id);
  }, [profile, group.id]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const clean = title.trim();
    if (clean.length < 2 || clean.length > 120) return setError(a.errTitle);
    if (!checkAll(clean, body).ok) return setError(t.moderation.blocked);
    setBusy(true);
    try {
      await createAnnouncement(profile, group.id, clean, body);
      setTitle("");
      setBody("");
      setShowForm(false);
    } catch (err) {
      setError(authErrorMessage(err, t));
    } finally {
      setBusy(false);
    }
  }

  async function onDelete(item: Announcement) {
    if (!(await confirm(a.deleteConfirm))) return;
    try {
      await deleteAnnouncement(group.id, item.id);
    } catch (err) {
      setError(authErrorMessage(err, t));
    }
  }

  return (
    <div className="flex flex-1 flex-col gap-4 overflow-y-auto py-4">
      {isOwner ? (
        <div className="flex justify-end">
          <Button className="h-10 px-4" onClick={() => setShowForm((v) => !v)}>
            {showForm ? (
              <X className="size-4" aria-hidden />
            ) : (
              <Plus className="size-4" aria-hidden />
            )}
            {showForm ? t.groups.cancel : a.new}
          </Button>
        </div>
      ) : (
        <p className="text-xs text-muted">{a.ownerOnly}</p>
      )}

      {showForm && (
        <form
          onSubmit={onSubmit}
          className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-5"
        >
          <Field
            label={a.titleLabel}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={120}
            autoFocus
          />
          <TextArea
            label={a.bodyLabel}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            maxLength={4000}
            rows={4}
          />
          <Button type="submit" disabled={busy}>
            {busy ? a.publishing : a.publish}
          </Button>
        </form>
      )}

      {error && <Alert>{error}</Alert>}

      {items === null ? (
        <p className="text-sm text-muted">{t.common.loading}</p>
      ) : items.length === 0 ? (
        <p className="mt-10 text-center text-sm text-muted">{a.empty}</p>
      ) : (
        items.map((item) => (
          <AnnouncementCard
            key={item.id}
            item={item}
            onDelete={isOwner ? () => onDelete(item) : undefined}
          />
        ))
      )}
    </div>
  );
}
