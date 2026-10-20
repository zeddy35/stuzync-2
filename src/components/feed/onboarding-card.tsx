"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { onSnapshot } from "firebase/firestore";
import { Check, X } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { myFirstPostQuery } from "@/lib/posts";
import type { Group, UserProfile } from "@/lib/types";
import { cn } from "@/lib/cn";

const key = (uid: string) => `stuzync.onboarding.hidden.${uid}`;

/** Yeni öğrenci için 3 adımlık başlangıç kartı. Hepsi bitince ya da gizlenince kaybolur. */
export function OnboardingCard({
  profile,
  groups,
  onWrite,
}: {
  profile: UserProfile;
  groups: Group[] | null;
  onWrite: () => void;
}) {
  const { t } = useI18n();
  const o = t.feed.onboarding;
  const [hasPost, setHasPost] = useState<boolean | null>(null);
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    try {
      setHidden(localStorage.getItem(key(profile.uid)) === "1");
    } catch {
      setHidden(false);
    }
  }, [profile.uid]);

  useEffect(
    () =>
      onSnapshot(
        myFirstPostQuery(profile),
        (s) => setHasPost(!s.empty),
        () => setHasPost(false),
      ),
    [profile],
  );

  if (hidden || groups === null || hasPost === null) return null;

  const steps = [
    { done: !!profile.photoURL, label: o.photo, href: "/settings" },
    { done: groups.length > 0, label: o.group, href: "/groups" },
    { done: hasPost, label: o.post, onClick: onWrite },
  ];
  const doneCount = steps.filter((s) => s.done).length;
  if (doneCount === steps.length) return null;

  function hide() {
    setHidden(true);
    try {
      localStorage.setItem(key(profile.uid), "1");
    } catch {
      // yok say
    }
  }

  return (
    <section className="mb-4 rounded-2xl border border-brand/30 bg-brand-soft/60 p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold">{o.title}</h2>
          <p className="mt-0.5 text-sm text-muted">{o.hint}</p>
        </div>
        <button
          type="button"
          onClick={hide}
          aria-label={o.dismiss}
          className="grid size-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-surface"
        >
          <X className="size-4" aria-hidden />
        </button>
      </div>

      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface">
        <div
          className="h-full rounded-full bg-brand transition-all"
          style={{ width: `${(doneCount / steps.length) * 100}%` }}
        />
      </div>
      <p className="mt-1.5 text-xs text-muted">
        {o.progress(doneCount, steps.length)}
      </p>

      <ol className="mt-3 grid gap-2 sm:grid-cols-3">
        {steps.map((s, i) => {
          const inner = (
            <>
              <span
                className={cn(
                  "grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold",
                  s.done
                    ? "bg-brand text-brand-foreground"
                    : "border border-brand/40 text-brand",
                )}
              >
                {s.done ? <Check className="size-3.5" aria-hidden /> : i + 1}
              </span>
              <span
                className={cn(
                  "text-sm font-medium",
                  s.done && "text-muted line-through",
                )}
              >
                {s.label}
              </span>
            </>
          );
          const cls =
            "flex w-full items-center gap-2 rounded-xl bg-surface px-3 py-2.5 text-left transition-colors hover:ring-1 hover:ring-brand/40";
          return (
            <li key={s.label}>
              {s.done ? (
                <div className={cn(cls, "hover:ring-0")}>{inner}</div>
              ) : s.href ? (
                <Link href={s.href} className={cls}>
                  {inner}
                </Link>
              ) : (
                <button type="button" onClick={s.onClick} className={cls}>
                  {inner}
                </button>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
