"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { authErrorMessage } from "@/lib/auth-errors";
import { checkAll } from "@/lib/moderation/word-filter";
import { setJoinSettings } from "@/lib/groups";
import type { Group } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { cn } from "@/lib/cn";

/** Kurucu: herkes katılabilir mi, yoksa sorular + onay mı? */
export function JoinSettings({ group }: { group: Group }) {
  const { t } = useI18n();
  const m = t.groups.manage;
  const [mode, setMode] = useState<"open" | "approval">(
    group.joinMode ?? "open",
  );
  const [questions, setQuestions] = useState<string[]>(
    group.joinQuestions?.length ? group.joinQuestions : [""],
  );
  const [status, setStatus] = useState<{
    tone: "danger" | "success";
    text: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);

  async function save() {
    setStatus(null);
    if (!checkAll(...questions).ok)
      return setStatus({ tone: "danger", text: t.moderation.blocked });
    setBusy(true);
    try {
      await setJoinSettings(
        group.id,
        mode,
        mode === "approval" ? questions : [],
      );
      setStatus({ tone: "success", text: t.groups.roles.saved });
    } catch (err) {
      setStatus({ tone: "danger", text: authErrorMessage(err, t) });
    } finally {
      setBusy(false);
    }
  }

  const option = (v: "open" | "approval", title: string, hint: string) => (
    <label
      className={cn(
        "flex cursor-pointer gap-2.5 rounded-lg border p-3",
        mode === v
          ? "border-brand bg-brand-soft/50"
          : "border-line hover:bg-line/30",
      )}
    >
      <input
        type="radio"
        name="joinMode"
        checked={mode === v}
        onChange={() => setMode(v)}
        className="mt-0.5 size-4 accent-[var(--brand)]"
      />
      <span>
        <span className="block text-sm font-medium">{title}</span>
        <span className="block text-xs text-muted">{hint}</span>
      </span>
    </label>
  );

  return (
    <section className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4">
      <p className="text-sm font-semibold">{m.joinMode}</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {option("open", m.open, m.openHint)}
        {option("approval", m.approval, m.approvalHint)}
      </div>
      {mode === "approval" && (
        <div className="flex flex-col gap-2">
          <p className="text-xs font-medium text-muted">{m.questions}</p>
          {questions.map((q, i) => (
            <div key={i} className="flex gap-2">
              <input
                value={q}
                maxLength={200}
                placeholder={m.questionPlaceholder(i + 1)}
                onChange={(e) =>
                  setQuestions((qs) =>
                    qs.map((x, j) => (j === i ? e.target.value : x)),
                  )
                }
                className="h-9 flex-1 rounded-lg border border-line bg-background px-3 text-sm outline-none focus:border-brand focus:bg-surface"
              />
              {questions.length > 1 && (
                <button
                  type="button"
                  aria-label={t.common.cancel}
                  onClick={() =>
                    setQuestions((qs) => qs.filter((_, j) => j !== i))
                  }
                  className="grid size-9 place-items-center rounded-lg text-muted hover:bg-line/40"
                >
                  <X className="size-4" aria-hidden />
                </button>
              )}
            </div>
          ))}
          {questions.length < 5 && (
            <button
              type="button"
              onClick={() => setQuestions((qs) => [...qs, ""])}
              className="flex items-center gap-1 self-start text-xs font-semibold text-brand hover:underline"
            >
              <Plus className="size-3.5" aria-hidden />
              {m.addQuestion}
            </button>
          )}
        </div>
      )}
      {status && <Alert tone={status.tone}>{status.text}</Alert>}
      <Button
        onClick={save}
        disabled={busy}
        className="h-9 self-start px-4 text-sm"
      >
        {m.saveJoin}
      </Button>
    </section>
  );
}
