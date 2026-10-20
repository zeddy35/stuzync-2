"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { TriangleAlert } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { deleteAccount } from "@/lib/account";
import { authErrorMessage } from "@/lib/auth-errors";
import type { UserProfile } from "@/lib/types";
import { Field } from "@/components/ui/field";
import { Alert } from "@/components/ui/alert";

export function DeleteAccount({ profile }: { profile: UserProfile }) {
  const router = useRouter();
  const { t } = useI18n();
  const s = t.settings;
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!password) return;
    setBusy(true);
    setError(null);
    try {
      await deleteAccount(profile, password);
      router.replace("/");
    } catch (err) {
      setError(authErrorMessage(err, t));
      setBusy(false);
    }
  }

  return (
    <section className="mt-6 rounded-2xl border border-danger/30 bg-surface p-5">
      <div className="flex items-center gap-2 text-danger">
        <TriangleAlert className="size-5" aria-hidden />
        <h2 className="font-semibold">{s.dangerZone}</h2>
      </div>
      <p className="mt-1 text-sm text-muted">{s.deleteIntro}</p>

      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="mt-4 text-sm font-semibold text-danger hover:underline"
        >
          {s.deleteStart}
        </button>
      ) : (
        <form onSubmit={onSubmit} className="mt-4 flex flex-col gap-3">
          <Field
            label={s.deletePassword}
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoFocus
          />
          {error && <Alert>{error}</Alert>}
          <button
            type="submit"
            disabled={busy || !password}
            className="h-11 self-start rounded-xl bg-danger px-5 text-sm font-semibold text-white disabled:opacity-50"
          >
            {busy ? s.deleting : s.deleteConfirm}
          </button>
        </form>
      )}
    </section>
  );
}
