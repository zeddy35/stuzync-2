"use client";

import { useConfirm } from "@/components/ui/confirm-dialog";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { onSnapshot, type DocumentData } from "firebase/firestore";
import {
  Bot,
  EyeOff,
  ImageOff,
  ShieldCheck,
  Trash2,
  UserX,
  CheckCircle2,
} from "lucide-react";
import { removeAvatar } from "@/lib/avatar";
import { useAuth } from "@/contexts/auth-provider";
import { useI18n } from "@/i18n/provider";
import { authErrorMessage } from "@/lib/auth-errors";
import {
  canHide,
  hideContent,
  unhideContent,
  loadTarget,
  openReportsQuery,
  removeContent,
  resolveReports,
  setBanned,
  liftBan,
  toReport,
} from "@/lib/moderation/reports";
import { bannedQuery } from "@/lib/moderation/restrictions";
import type { Report, Restriction } from "@/lib/types";
import { Alert } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/cn";

interface Case {
  path: string;
  reports: Report[];
  target: DocumentData | null | undefined; // undefined: yükleniyor, null: silinmiş
}

/** Hedef belgeden okunabilir önizleme metni çıkarır. */
function preview(d: DocumentData | null | undefined): {
  text: string;
  author?: string;
} {
  if (!d) return { text: "" };
  const text = [
    d.title,
    d.text,
    d.body,
    d.name,
    d.description,
    d.displayName,
    d.headline,
    d.role,
    d.org,
  ]
    .filter((x) => typeof x === "string" && x)
    .join(" · ");
  return { text, author: d.authorName ?? d.uploaderName ?? d.displayName };
}

export default function ModerationPage() {
  const router = useRouter();
  const { profile, isModerator } = useAuth();
  const { t, locale } = useI18n();
  const m = t.moderation;
  const p = m.panel;
  const confirm = useConfirm();
  const [reports, setReports] = useState<Report[] | null>(null);
  const [targets, setTargets] = useState<Record<string, DocumentData | null>>(
    {},
  );
  const [banned, setBannedUsers] = useState<
    (Restriction & { email: string })[]
  >([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    if (profile && !isModerator) router.replace("/feed");
  }, [profile, isModerator, router]);

  useEffect(() => {
    if (!profile || !isModerator) return;
    const u1 = onSnapshot(
      openReportsQuery(profile.university),
      (s) => setReports(s.docs.map(toReport)),
      (err) => setError(authErrorMessage(err, t)),
    );
    const u2 = onSnapshot(
      bannedQuery(profile.university),
      (s) =>
        setBannedUsers(
          s.docs.map((d) => ({ ...(d.data() as Restriction), email: d.id })),
        ),
      (err) => setError(authErrorMessage(err, t)),
    );
    return () => {
      u1();
      u2();
    };
  }, [profile, isModerator, t]);

  // Aynı içeriğe gelen bildirimleri tek "vaka"da topla
  const cases: Case[] = useMemo(() => {
    const byPath = new Map<string, Report[]>();
    for (const r of reports ?? [])
      byPath.set(r.targetPath, [...(byPath.get(r.targetPath) ?? []), r]);
    return [...byPath].map(([path, rs]) => ({
      path,
      reports: rs,
      target: targets[path],
    }));
  }, [reports, targets]);

  // Önizleme için hedef belgeleri yükle
  useEffect(() => {
    for (const c of cases) {
      if (c.path in targets) continue;
      void loadTarget(c.path).then((d) =>
        setTargets((prev) => ({ ...prev, [c.path]: d })),
      );
    }
  }, [cases, targets]);

  async function act(
    c: Case,
    action: "hide" | "remove" | "ban" | "dismiss" | "removePhoto",
  ) {
    if (!profile) return;
    if (action === "remove" && !(await confirm(p.confirmRemove))) return;
    if (
      action === "ban" &&
      !(await confirm({ message: p.confirmBan, confirmLabel: p.ban }))
    )
      return;
    setBusy(c.path);
    setError(null);
    try {
      const first0 = c.reports[0];
      const authorId = first0.targetAuthorId;
      if (action === "hide") await hideContent(c.path);
      if (action === "removePhoto") await removeAvatar(authorId);
      if (action === "remove" && c.target)
        await removeContent(c.path, c.target);
      if (action === "ban") {
        await setBanned(profile.uid, authorId, true);
        // Kısıtlanan kişinin içeriği de görünmesin
        if (canHide(c.reports[0].targetType) && c.target)
          await hideContent(c.path);
      }
      // Yoksay: yapay zekanın gizlediği topluluğu geri aç
      if (
        action === "dismiss" &&
        first0.targetType === "group" &&
        c.target?.hidden
      )
        await unhideContent(c.path);
      await resolveReports(
        c.reports,
        profile.uid,
        action === "dismiss" ? "dismissed" : "resolved",
        action,
      );
    } catch (err) {
      setError(authErrorMessage(err, t));
    } finally {
      setBusy(null);
    }
  }

  async function unban(u: Restriction & { email: string }) {
    if (!profile) return;
    setBusy(u.uid);
    try {
      await liftBan(profile.uid, u);
    } catch (err) {
      setError(authErrorMessage(err, t));
    } finally {
      setBusy(null);
    }
  }

  if (!profile || !isModerator)
    return <p className="text-sm text-muted">{t.common.loading}</p>;

  const dateFmt = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <div className="mx-auto max-w-3xl">
      <div className="flex items-center gap-2">
        <ShieldCheck className="size-6 text-brand" aria-hidden />
        <h1 className="text-2xl font-bold">{p.title}</h1>
      </div>
      <p className="mt-1 text-sm text-muted">{p.hint}</p>

      {error && (
        <div className="mt-4">
          <Alert>{error}</Alert>
        </div>
      )}

      <h2 className="mt-8 text-lg font-bold">
        {p.open} {reports ? `(${cases.length})` : ""}
      </h2>
      <div className="mt-3 flex flex-col gap-3">
        {reports === null ? (
          <p className="text-sm text-muted">{t.common.loading}</p>
        ) : cases.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-line p-6 text-center text-sm text-muted">
            {p.empty}
          </p>
        ) : (
          cases.map((c) => {
            const first = c.reports[0];
            const pv = preview(c.target);
            const ai = c.reports.some((r) => r.source === "ai");
            const reasons = [...new Set(c.reports.map((r) => r.reason))];
            const notes = c.reports.map((r) => r.note).filter(Boolean);
            const disabled = busy === c.path;
            return (
              <article
                key={c.path}
                className="rounded-2xl border border-line bg-surface p-5"
              >
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded-full bg-brand-soft px-2.5 py-0.5 font-semibold text-brand">
                    {m.targetTypes[first.targetType]}
                  </span>
                  {ai && (
                    <span className="flex items-center gap-1 rounded-full bg-accent-soft px-2.5 py-0.5 font-semibold">
                      <Bot className="size-3.5" aria-hidden />
                      {p.source.ai}
                    </span>
                  )}
                  <span className="rounded-full bg-danger/10 px-2.5 py-0.5 font-semibold text-danger">
                    {p.reportedBy(c.reports.length)}
                  </span>
                  {reasons.map((r) => (
                    <span
                      key={r}
                      className="rounded-full bg-line/60 px-2.5 py-0.5 text-muted"
                    >
                      {m.reasons[r]}
                    </span>
                  ))}
                  <span className="ml-auto text-muted">
                    {first.createdAt
                      ? dateFmt.format(first.createdAt.toDate())
                      : ""}
                  </span>
                </div>

                <div className="mt-3 flex gap-3">
                  {pv.author && (
                    <Avatar
                      name={pv.author}
                      src={
                        typeof c.target?.photoURL === "string"
                          ? c.target.photoURL
                          : null
                      }
                      className="size-9 text-xs"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    {pv.author && (
                      <p className="text-sm font-semibold">{pv.author}</p>
                    )}
                    {c.target === undefined ? (
                      <p className="text-sm text-muted">{t.common.loading}</p>
                    ) : c.target === null ? (
                      <p className="text-sm italic text-muted">
                        {p.contentGone}
                      </p>
                    ) : (
                      <p className="whitespace-pre-wrap break-words rounded-lg bg-line/40 px-3 py-2 text-sm">
                        {pv.text}
                      </p>
                    )}
                    {notes.length > 0 && (
                      <ul className="mt-2 list-disc pl-5 text-xs text-muted">
                        {notes.map((n, i) => (
                          <li key={i}>{n}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  {canHide(first.targetType) && c.target && (
                    <ActionButton
                      icon={EyeOff}
                      disabled={disabled}
                      onClick={() => act(c, "hide")}
                    >
                      {p.hide}
                    </ActionButton>
                  )}
                  {c.target && first.targetType !== "user" && (
                    <ActionButton
                      icon={Trash2}
                      danger
                      disabled={disabled}
                      onClick={() => act(c, "remove")}
                    >
                      {p.remove}
                    </ActionButton>
                  )}
                  {first.targetType === "user" &&
                    typeof c.target?.photoURL === "string" && (
                      <ActionButton
                        icon={ImageOff}
                        danger
                        disabled={disabled}
                        onClick={() => act(c, "removePhoto")}
                      >
                        {p.removePhoto}
                      </ActionButton>
                    )}
                  {first.targetAuthorId !== profile.uid && (
                    <ActionButton
                      icon={UserX}
                      danger
                      disabled={disabled}
                      onClick={() => act(c, "ban")}
                    >
                      {p.ban}
                    </ActionButton>
                  )}
                  <ActionButton
                    icon={CheckCircle2}
                    disabled={disabled}
                    onClick={() => act(c, "dismiss")}
                  >
                    {p.dismiss}
                  </ActionButton>
                </div>
              </article>
            );
          })
        )}
      </div>

      <h2 className="mt-10 text-lg font-bold">{p.banned}</h2>
      <div className="mt-3 flex flex-col gap-2">
        {banned.length === 0 ? (
          <p className="text-sm text-muted">{p.noBanned}</p>
        ) : (
          banned.map((u) => (
            <div
              key={u.uid}
              className="flex items-center gap-3 rounded-xl border border-line bg-surface p-3"
            >
              <Avatar
                name={u.displayName}
                src={null}
                className="size-9 text-xs"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">
                  {u.displayName}
                </p>
                <p className="truncate text-xs text-muted">{u.email}</p>
              </div>
              <ActionButton
                icon={CheckCircle2}
                disabled={busy === u.uid}
                onClick={() => unban(u)}
              >
                {p.unban}
              </ActionButton>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function ActionButton({
  icon: Icon,
  danger,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  icon: React.ComponentType<{ className?: string }>;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      className={cn(
        "flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors disabled:opacity-50",
        danger
          ? "border-danger/30 text-danger hover:bg-danger/10"
          : "border-line hover:bg-line/40",
      )}
      {...props}
    >
      <Icon className="size-4" />
      {children}
    </button>
  );
}
