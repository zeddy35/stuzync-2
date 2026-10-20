"use client";

import { useState, type FormEvent } from "react";
import { Flag } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { useAuth } from "@/contexts/auth-provider";
import { authErrorMessage } from "@/lib/auth-errors";
import { submitReport, type ReportTarget } from "@/lib/moderation/reports";
import type { ReportReason } from "@/lib/types";
import { cn } from "@/lib/cn";

const REASONS: ReportReason[] = ["harassment", "hate", "inappropriate", "spam", "other"];

/**
 * İçerik bildirme butonu. Kendi içeriğinde görünmez.
 * Tıklanınca küçük bir form açılır (neden + isteğe bağlı not).
 */
export function ReportButton({
  target,
  className,
  compact = false,
}: {
  target: ReportTarget;
  className?: string;
  /** Mesaj balonları gibi dar yerler için sadece ikon */
  compact?: boolean;
}) {
  const { profile } = useAuth();
  const { t } = useI18n();
  const m = t.moderation;
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason>("harassment");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ tone: "ok" | "err"; text: string } | null>(null);

  if (!profile || profile.uid === target.authorId) return null;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!profile) return;
    setBusy(true);
    try {
      const r = await submitReport(profile, target, reason, note);
      setResult({ tone: "ok", text: r === "sent" ? m.sent : m.already });
      setOpen(false);
      setNote("");
    } catch (err) {
      setResult({ tone: "err", text: authErrorMessage(err, t) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={cn("relative", className)}>
      <button
        type="button"
        onClick={() => {
          setOpen((v) => !v);
          setResult(null);
        }}
        aria-expanded={open}
        aria-label={m.report}
        title={m.report}
        className={cn(
          "flex items-center gap-1.5 rounded-lg text-muted transition-colors hover:bg-line/40 hover:text-danger",
          compact ? "size-7 justify-center" : "px-3 py-1.5 text-sm",
        )}
      >
        <Flag className={compact ? "size-3.5" : "size-4"} aria-hidden />
        {!compact && <span className="hidden sm:inline">{m.report}</span>}
      </button>

      {result && !open && (
        <p
          role="status"
          className={cn(
            "absolute right-0 top-full z-10 mt-1 w-64 rounded-lg border border-line bg-surface p-2 text-xs shadow-lg",
            result.tone === "ok" ? "text-success" : "text-danger",
          )}
        >
          {result.text}
        </p>
      )}

      {open && (
        <form
          onSubmit={onSubmit}
          className="absolute right-0 top-full z-20 mt-1 w-72 rounded-xl border border-line bg-surface p-3 text-left shadow-xl"
        >
          <p className="text-sm font-semibold">{m.reportTitle}</p>
          <fieldset className="mt-2 flex flex-col gap-1">
            <legend className="sr-only">{m.reportTitle}</legend>
            {REASONS.map((r) => (
              <label
                key={r}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-1 py-1 text-sm hover:bg-line/40"
              >
                <input
                  type="radio"
                  name="reason"
                  value={r}
                  checked={reason === r}
                  onChange={() => setReason(r)}
                  className="accent-[var(--brand)]"
                />
                {m.reasons[r]}
              </label>
            ))}
          </fieldset>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={500}
            rows={2}
            placeholder={m.notePlaceholder}
            className="mt-2 w-full resize-none rounded-lg border border-line bg-surface px-2.5 py-2 text-sm outline-none focus:border-brand"
          />
          <div className="mt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg px-3 py-1.5 text-sm text-muted hover:bg-line/40"
            >
              {m.cancel}
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-danger px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-50"
            >
              {busy ? m.sending : m.send}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
