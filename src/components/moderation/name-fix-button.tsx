"use client";

import { useEffect, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { Lock, UserPen } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { useAuth } from "@/contexts/auth-provider";
import { authErrorMessage } from "@/lib/auth-errors";
import { checkText } from "@/lib/moderation/word-filter";
import { fixUserName, isModerator } from "@/lib/moderation/reports";
import { isAdmin } from "@/lib/admin";
import type { UserProfile } from "@/lib/types";
import { UserEmail } from "@/components/moderation/user-email";

/**
 * Kimlik taklidi: moderatör/yönetici, başkasının adını kullanan hesabın adını
 * düzeltir ve kilitler. Kilitli isim öğrenci tarafından değiştirilemez (kurallarda).
 */
export function NameFixButton({ user }: { user: UserProfile }) {
  const { profile } = useAuth();
  const { t } = useI18n();
  const n = t.moderation.nameFix;
  const [allowed, setAllowed] = useState(false);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(user.displayName);
  const [locked, setLocked] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!profile || profile.uid === user.uid) return;
    let alive = true;
    void Promise.all([isModerator(profile.uid), isAdmin(profile.uid)]).then(
      ([mod, adm]) => alive && setAllowed(mod || adm),
    );
    return () => {
      alive = false;
    };
  }, [profile, user.uid]);

  if (!allowed) return null;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const v = name.trim();
    if (v.length < 2) return;
    if (!checkText(v).ok) return setError(t.moderation.blocked);
    if (!profile) return;
    setBusy(true);
    setError(null);
    try {
      await fixUserName(profile.uid, user, v, locked);
      setOpen(false);
    } catch (err) {
      setError(authErrorMessage(err, t));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setName(user.displayName);
          setLocked(true);
          setOpen(true);
        }}
        title={n.button}
        aria-label={n.button}
        className="grid size-8 place-items-center rounded-full text-muted hover:bg-line/40 hover:text-foreground"
      >
        <UserPen className="size-4" aria-hidden />
      </button>
      {open &&
        createPortal(
          <div
            className="fixed inset-0 z-[60] grid place-items-center bg-foreground/30 p-4 backdrop-blur-[2px]"
            onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}
          >
            <form
              role="dialog"
              aria-modal="true"
              aria-label={n.title}
              onSubmit={onSubmit}
              className="flex w-full max-w-sm flex-col gap-3 rounded-2xl border border-line bg-surface p-4 shadow-2xl"
            >
              <div>
                <p className="font-semibold">{n.title}</p>
                <p className="mt-1 text-xs text-muted">{n.hint}</p>
              </div>
              <p className="rounded-lg bg-line/40 px-2.5 py-1.5 text-xs text-muted">
                <UserEmail uid={user.uid} />
              </p>
              <input
                value={name}
                maxLength={80}
                autoFocus
                onChange={(e) => setName(e.target.value)}
                className="h-10 rounded-lg border border-line bg-background px-3 text-sm outline-none focus:border-brand focus:bg-surface"
              />
              <label className="flex cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={locked}
                  onChange={(e) => setLocked(e.target.checked)}
                  className="accent-[var(--brand)]"
                />
                <Lock className="size-3.5 text-muted" aria-hidden />
                {n.lock}
              </label>
              {error && <p className="text-sm text-danger">{error}</p>}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-lg px-3 py-1.5 text-sm text-muted hover:bg-line/40"
                >
                  {t.moderation.cancel}
                </button>
                <button
                  type="submit"
                  disabled={busy || name.trim().length < 2}
                  className="rounded-lg bg-brand px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-50"
                >
                  {n.save}
                </button>
              </div>
            </form>
          </div>,
          document.body,
        )}
    </>
  );
}
