"use client";

import { useEffect, useState, type FormEvent } from "react";
import { onSnapshot } from "firebase/firestore";
import { Clock } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { authErrorMessage } from "@/lib/auth-errors";
import { checkAll } from "@/lib/moderation/word-filter";
import {
  cancelJoinRequest,
  joinGroup,
  joinRequestRef,
  sendJoinRequest,
} from "@/lib/groups";
import type { Group, UserProfile } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";

/**
 * Katıl butonu. Açık grupta direkt katılır; onaylı grupta soruları gösterir,
 * isteği gönderir ve onay beklerken durumunu gösterir.
 */
export function JoinAction({
  group,
  profile,
  compact = false,
}: {
  group: Group;
  profile: UserProfile;
  compact?: boolean;
}) {
  const { t } = useI18n();
  const c = t.groups.chat;
  const m = t.groups.manage;
  const approval = group.joinMode === "approval";
  const questions = group.joinQuestions ?? [];
  const [pending, setPending] = useState(false);
  const [open, setOpen] = useState(false);
  const [answers, setAnswers] = useState<string[]>(questions.map(() => ""));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!approval) return;
    return onSnapshot(
      joinRequestRef(group.id, profile.uid),
      (s) => setPending(s.exists() && s.get("status") === "pending"),
      () => setPending(false),
    );
  }, [approval, group.id, profile.uid]);

  if (group.hidden)
    return <p className="text-xs text-muted">{m.hiddenNotice}</p>;

  async function joinOpen() {
    setBusy(true);
    setError(null);
    try {
      await joinGroup(profile, group.id);
    } catch (err) {
      setError(authErrorMessage(err, t));
    } finally {
      setBusy(false);
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (answers.some((a) => !a.trim())) return setError(m.answerRequired);
    if (!checkAll(...answers).ok) return setError(t.moderation.blocked);
    setBusy(true);
    setError(null);
    try {
      await sendJoinRequest(profile, group.id, answers);
      setOpen(false);
    } catch (err) {
      setError(authErrorMessage(err, t));
    } finally {
      setBusy(false);
    }
  }

  const size = compact ? "h-8 px-3 text-xs" : "h-9 px-4";

  if (!approval)
    return (
      <div className="flex flex-col items-center gap-2">
        <Button
          onClick={joinOpen}
          disabled={busy || profile.banned}
          className={size}
        >
          {busy ? t.groups.joining : c.joinGroup}
        </Button>
        {error && <Alert>{error}</Alert>}
      </div>
    );

  if (pending)
    return (
      <div className="flex flex-col items-center gap-2 text-center">
        <p className="flex items-center gap-1.5 text-xs text-muted">
          <Clock className="size-3.5" aria-hidden />
          {m.requestPending}
        </p>
        <button
          type="button"
          onClick={() => void cancelJoinRequest(group.id, profile.uid)}
          className="text-xs font-semibold text-muted hover:text-danger"
        >
          {m.cancelRequest}
        </button>
      </div>
    );

  if (!open)
    return (
      <Button
        onClick={() =>
          questions.length
            ? setOpen(true)
            : void sendJoinRequest(profile, group.id, [])
        }
        disabled={profile.banned}
        className={size}
      >
        {m.requestJoin}
      </Button>
    );

  return (
    <form
      onSubmit={submit}
      className="flex w-full max-w-md flex-col gap-3 rounded-xl border border-line bg-surface p-4 text-left"
    >
      <p className="text-sm font-semibold">{m.requestTitle}</p>
      {questions.map((q, i) => (
        <label key={i} className="flex flex-col gap-1 text-sm">
          <span className="font-medium">{q}</span>
          <textarea
            value={answers[i] ?? ""}
            maxLength={500}
            rows={2}
            onChange={(e) =>
              setAnswers((a) => a.map((x, j) => (j === i ? e.target.value : x)))
            }
            className="resize-none rounded-lg border border-line bg-background px-3 py-2 text-sm outline-none focus:border-brand focus:bg-surface"
          />
        </label>
      ))}
      {error && <Alert>{error}</Alert>}
      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="secondary"
          className="h-9 px-4"
          onClick={() => setOpen(false)}
        >
          {t.common.cancel}
        </Button>
        <Button type="submit" disabled={busy} className="h-9 px-4">
          {m.requestSend}
        </Button>
      </div>
    </form>
  );
}
