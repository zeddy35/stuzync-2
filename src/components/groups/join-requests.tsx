"use client";

import { useEffect, useState } from "react";
import { onSnapshot } from "firebase/firestore";
import { Check, UserPlus, X } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { authErrorMessage } from "@/lib/auth-errors";
import { decideJoin, joinRequestsQuery } from "@/lib/groups";
import type { Group, JoinRequest, UserProfile } from "@/lib/types";
import { Avatar } from "@/components/ui/avatar";
import { Alert } from "@/components/ui/alert";

/** Kurucu/yönetici: bekleyen katılım istekleri, cevaplarıyla birlikte. */
export function JoinRequests({
  group,
  profile,
}: {
  group: Group;
  profile: UserProfile;
}) {
  const { t } = useI18n();
  const m = t.groups.manage;
  const [items, setItems] = useState<JoinRequest[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(
    () =>
      onSnapshot(
        joinRequestsQuery(group.id),
        (s) =>
          setItems(
            s.docs
              .map((d) => ({
                uid: d.id,
                ...(d.data() as Omit<JoinRequest, "uid">),
              }))
              .filter((r) => r.status === "pending"),
          ),
        () => setItems([]),
      ),
    [group.id],
  );

  async function decide(r: JoinRequest, status: "approved" | "rejected") {
    setBusy(r.uid);
    setError(null);
    try {
      await decideJoin(group.id, r.uid, status, profile.uid);
    } catch (err) {
      setError(authErrorMessage(err, t));
    } finally {
      setBusy(null);
    }
  }

  if (items === null) return null;
  const questions = group.joinQuestions ?? [];

  return (
    <section className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4">
      <p className="flex items-center gap-2 text-sm font-semibold">
        <UserPlus className="size-4 text-brand" aria-hidden />
        {m.requests(items.length)}
      </p>
      {error && <Alert>{error}</Alert>}
      {items.length === 0 ? (
        <p className="text-xs text-muted">{m.noRequests}</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {items.map((r) => (
            <li
              key={r.uid}
              className="rounded-lg border border-line bg-background p-3"
            >
              <div className="flex items-center gap-2.5">
                <Avatar
                  name={r.displayName}
                  uid={r.uid}
                  className="size-8 text-[10px]"
                />
                <p className="min-w-0 flex-1 truncate text-sm font-semibold">
                  {r.displayName}
                </p>
                <button
                  type="button"
                  disabled={busy === r.uid}
                  onClick={() => decide(r, "rejected")}
                  className="flex items-center gap-1 rounded-lg border border-line px-2.5 py-1 text-xs font-medium hover:bg-danger/10 hover:text-danger disabled:opacity-50"
                >
                  <X className="size-3.5" aria-hidden />
                  {m.reject}
                </button>
                <button
                  type="button"
                  disabled={busy === r.uid}
                  onClick={() => decide(r, "approved")}
                  className="flex items-center gap-1 rounded-lg bg-brand px-2.5 py-1 text-xs font-semibold text-brand-foreground hover:bg-brand-dark disabled:opacity-50"
                >
                  <Check className="size-3.5" aria-hidden />
                  {m.approve}
                </button>
              </div>
              {r.answers.length > 0 && (
                <dl className="mt-2 flex flex-col gap-1.5 text-xs">
                  {r.answers.map((a, i) => (
                    <div key={i}>
                      <dt className="font-medium text-muted">
                        {questions[i] ?? `${i + 1}.`}
                      </dt>
                      <dd className="whitespace-pre-wrap break-words">{a}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
