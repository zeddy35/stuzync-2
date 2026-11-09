"use client";

import { useConfirm } from "@/components/ui/confirm-dialog";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { onSnapshot } from "firebase/firestore";
import {
  BadgeCheck,
  Bug,
  Gauge,
  RefreshCw,
  Search,
  ShieldCheck,
  ShieldOff,
  UserCheck,
  UserX,
  X,
} from "lucide-react";
import { UserEmail } from "@/components/moderation/user-email";
import { useAuth } from "@/contexts/auth-provider";
import { useI18n } from "@/i18n/provider";
import { authErrorMessage } from "@/lib/auth-errors";
import {
  loadActivity,
  loadStats,
  moderatorsQuery,
  recentUsersQuery,
  setModerator,
  setOfficial,
  setUserBanned,
  clientErrorsQuery,
  deleteClientError,
  type AdminStats,
  type ClientError,
  type DayActivity,
} from "@/lib/admin";
import type { UserProfile } from "@/lib/types";
import { Alert } from "@/components/ui/alert";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/cn";

/** Grafik çubuk rengi: marka turkuazının grafik adımı (validate_palette ile doğrulandı). */
const BAR = "#0D9488";

export default function AdminPage() {
  const router = useRouter();
  const { profile, isAdmin } = useAuth();
  const { t, locale } = useI18n();
  const confirm = useConfirm();
  const a = t.admin;
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [activity, setActivity] = useState<DayActivity[] | null>(null);
  const [users, setUsers] = useState<UserProfile[] | null>(null);
  const [mods, setMods] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (profile && !isAdmin) router.replace("/feed");
  }, [profile, isAdmin, router]);

  const refresh = useCallback(async () => {
    if (!profile) return;
    setError(null);
    const [st, act] = await Promise.allSettled([
      loadStats(profile.university),
      loadActivity(14),
    ]);
    const problems: unknown[] = [];
    if (st.status === "fulfilled") {
      setStats(st.value.stats);
      problems.push(...st.value.errors);
    } else problems.push(st.reason);
    if (act.status === "fulfilled") setActivity(act.value);
    else {
      console.error("[admin] aktivite yüklenemedi:", act.reason);
      setActivity([]);
      problems.push(act.reason);
    }
    if (problems.length) {
      const e = problems[0] as { code?: string; message?: string };
      // İndeks oluşurken Firestore "failed-precondition" döner: birkaç dakika sürer.
      setError(
        e?.code === "failed-precondition"
          ? a.indexBuilding
          : `${a.partialError} (${e?.code ?? e?.message ?? "?"})`,
      );
    }
  }, [profile, a]);

  useEffect(() => {
    if (!profile || !isAdmin) return;
    void refresh();
    const u1 = onSnapshot(
      recentUsersQuery(profile.university),
      (s) => setUsers(s.docs.map((d) => d.data() as UserProfile)),
      (err) => setError(authErrorMessage(err, t)),
    );
    const u2 = onSnapshot(
      moderatorsQuery(profile.university),
      (s) => setMods(new Set(s.docs.map((d) => d.id))),
      (err) => setError(authErrorMessage(err, t)),
    );
    return () => {
      u1();
      u2();
    };
  }, [profile, isAdmin, refresh, t]);

  const filtered = useMemo(() => {
    const q = search.trim().toLocaleLowerCase("tr");
    if (!users) return null;
    if (!q) return users;
    return users.filter((u) =>
      [u.displayName, u.department]
        .filter(Boolean)
        .some((v) => v!.toLocaleLowerCase("tr").includes(q)),
    );
  }, [users, search]);

  async function run(id: string, fn: () => Promise<void>) {
    setBusy(id);
    setError(null);
    try {
      await fn();
    } catch (err) {
      setError(authErrorMessage(err, t));
    } finally {
      setBusy(null);
    }
  }

  if (!profile || !isAdmin)
    return <p className="text-sm text-muted">{t.common.loading}</p>;

  const joined = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const consentPct =
    stats?.users && stats.consent !== null
      ? Math.round((stats.consent / stats.users) * 100)
      : null;
  const tiles: {
    label: string;
    value: number | null | undefined;
    sub?: string;
  }[] = [
    { label: a.stats.users, value: stats?.users },
    {
      label: a.stats.consent,
      value: stats?.consent,
      sub: consentPct !== null ? a.consentRate(consentPct) : undefined,
    },
    { label: a.stats.groups, value: stats?.groups },
    { label: a.stats.posts, value: stats?.posts },
    { label: a.stats.postsWeek, value: stats?.postsWeek },
    { label: a.stats.openReports, value: stats?.openReports },
    { label: a.stats.moderators, value: stats?.moderators },
  ];

  return (
    <div className="mx-auto max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Gauge className="size-6 text-brand" aria-hidden />
            <h1 className="text-2xl font-bold">{a.title}</h1>
          </div>
          <p className="mt-1 text-sm text-muted">{a.hint}</p>
        </div>
        <button
          type="button"
          onClick={() => void refresh()}
          className="flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-sm font-medium hover:bg-line/40"
        >
          <RefreshCw className="size-4" aria-hidden />
          {a.refresh}
        </button>
      </div>

      {error && (
        <div className="mt-4">
          <Alert>{error}</Alert>
        </div>
      )}

      {/* İstatistik kutuları */}
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {tiles.map((tile) => (
          <div
            key={tile.label}
            className="rounded-2xl border border-line bg-surface p-4"
          >
            <p className="text-xs font-medium text-muted">{tile.label}</p>
            <p className="mt-1 font-display text-3xl font-bold tabular-nums">
              {tile.value ?? "–"}
            </p>
            {tile.sub && (
              <p className="mt-0.5 text-xs text-muted">{tile.sub}</p>
            )}
          </div>
        ))}
      </div>

      {/* Günlük aktif öğrenci grafiği */}
      <section className="mt-6 rounded-2xl border border-line bg-surface p-5">
        <h2 className="font-semibold">{a.activity}</h2>
        <p className="mt-0.5 text-xs text-muted">{a.activityHint}</p>
        {activity && activity.length > 0 ? (
          <ActivityChart data={activity} locale={locale} />
        ) : activity ? (
          <p className="mt-6 text-sm text-muted">{a.noActivity}</p>
        ) : (
          <p className="mt-6 text-sm text-muted">{t.common.loading}</p>
        )}
      </section>

      {/* Kullanıcılar */}
      <section className="mt-6 rounded-2xl border border-line bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4">
          <h2 className="font-semibold">
            {a.users}{" "}
            {users ? (
              <span className="text-muted">({users.length})</span>
            ) : null}
          </h2>
          <label className="flex w-full items-center gap-2 rounded-lg border border-line px-3 py-1.5 sm:w-72">
            <Search className="size-4 text-muted" aria-hidden />
            <span className="sr-only">{a.search}</span>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={a.search}
              className="w-full bg-transparent text-sm outline-none placeholder:text-muted"
            />
          </label>
        </div>

        {filtered === null ? (
          <p className="p-4 text-sm text-muted">{t.common.loading}</p>
        ) : filtered.length === 0 ? (
          <p className="p-4 text-sm text-muted">{a.noResults}</p>
        ) : (
          <ul className="divide-y divide-line">
            {filtered.map((u) => {
              const me = u.uid === profile.uid;
              const isMod = mods.has(u.uid);
              const disabled = busy === u.uid;
              return (
                <li
                  key={u.uid}
                  className="flex flex-wrap items-center gap-3 p-4"
                >
                  <Avatar
                    name={u.displayName}
                    src={u.photoURL ?? null}
                    className="size-10 text-xs"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate text-sm font-semibold">
                        {u.displayName}
                      </span>
                      {me && (
                        <span className="text-xs text-muted">({a.you})</span>
                      )}
                      {isMod && <Chip tone="brand">{a.roles.moderator}</Chip>}
                      {u.official && (
                        <Chip tone="brand">{a.roles.official}</Chip>
                      )}
                      {u.banned && <Chip tone="danger">{a.roles.banned}</Chip>}
                      {u.researchConsent && <Chip>{a.roles.consent}</Chip>}
                    </p>
                    <p className="truncate text-xs text-muted">
                      <UserEmail uid={u.uid} />
                      {u.department ? ` · ${u.department}` : ""}
                      {u.createdAt
                        ? ` · ${a.joined}: ${joined.format(u.createdAt.toDate())}`
                        : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <Action
                      disabled={disabled}
                      icon={isMod ? ShieldOff : ShieldCheck}
                      onClick={() =>
                        run(u.uid, () => setModerator(u, profile.uid, !isMod))
                      }
                    >
                      {isMod ? a.removeModerator : a.makeModerator}
                    </Action>
                    <Action
                      disabled={disabled}
                      icon={BadgeCheck}
                      onClick={() =>
                        run(u.uid, () => setOfficial(u.uid, !u.official))
                      }
                    >
                      {u.official ? a.removeBadge : a.giveBadge}
                    </Action>
                    {!me && (
                      <Action
                        disabled={disabled}
                        danger={!u.banned}
                        icon={u.banned ? UserCheck : UserX}
                        onClick={async () => {
                          if (
                            !u.banned &&
                            !(await confirm({
                              message: a.confirmBan(u.displayName),
                              confirmLabel: a.ban,
                            }))
                          )
                            return;
                          void run(u.uid, () =>
                            setUserBanned(profile.uid, u, !u.banned),
                          );
                        }}
                      >
                        {u.banned ? a.unban : a.ban}
                      </Action>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <ErrorsSection />
    </div>
  );
}

/** Son tarayıcı hataları (hata takibi). */
function ErrorsSection() {
  const { t, locale } = useI18n();
  const a = t.admin;
  const [items, setItems] = useState<ClientError[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  useEffect(
    () =>
      onSnapshot(
        clientErrorsQuery(),
        (s) =>
          setItems(
            s.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<ClientError, "id">),
            })),
          ),
        () => setItems([]),
      ),
    [],
  );

  const fmt = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <section className="mt-6 rounded-2xl border border-line bg-surface">
      <div className="border-b border-line p-4">
        <h2 className="flex items-center gap-2 font-semibold">
          <Bug className="size-4 text-brand" aria-hidden />
          {a.errors}
        </h2>
        <p className="mt-0.5 text-xs text-muted">{a.errorsHint}</p>
      </div>
      {items === null ? (
        <p className="p-4 text-sm text-muted">{t.common.loading}</p>
      ) : items.length === 0 ? (
        <p className="p-4 text-sm text-muted">{a.noErrors}</p>
      ) : (
        <ul className="divide-y divide-line">
          {items.map((e) => (
            <li key={e.id} className="p-4">
              <div className="flex items-start gap-3">
                <button
                  type="button"
                  onClick={() => setOpen(open === e.id ? null : e.id)}
                  className="min-w-0 flex-1 text-left"
                >
                  <p className="truncate font-mono text-sm text-danger">
                    {e.message}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-muted">
                    {e.path} ·{" "}
                    {e.createdAt ? fmt.format(e.createdAt.toDate()) : ""}
                  </p>
                </button>
                <button
                  type="button"
                  aria-label={a.deleteError}
                  title={a.deleteError}
                  onClick={() => void deleteClientError(e.id)}
                  className="grid size-7 shrink-0 place-items-center rounded-lg text-muted hover:bg-line/40"
                >
                  <X className="size-4" aria-hidden />
                </button>
              </div>
              {open === e.id && (
                <pre className="mt-2 max-h-60 overflow-auto rounded-lg bg-background p-3 text-[11px] leading-relaxed text-muted">
                  {e.stack || "—"}
                  {"\n\n"}
                  {e.ua}
                </pre>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/* ------------------------------------------------------------------ */

function ActivityChart({
  data,
  locale,
}: {
  data: DayActivity[];
  locale: string;
}) {
  const { t } = useI18n();
  const a = t.admin;
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...data.map((d) => d.people));
  // Okunaklı tam sayı ekseni: üst sınırı yuvarla
  const top = max <= 5 ? 5 : Math.ceil(max / 5) * 5;
  const label = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
  });
  const dateOf = (day: string) => new Date(`${day}T12:00:00`);

  return (
    <div className="mt-4">
      <div className="relative flex h-44 gap-2">
        {/* Y ekseni */}
        <div className="flex w-6 flex-col justify-between pb-5 text-right text-[10px] tabular-nums text-muted">
          <span>{top}</span>
          <span>{top / 2}</span>
          <span>0</span>
        </div>
        <div className="relative flex-1">
          {/* Izgara (çekinik) */}
          <div className="pointer-events-none absolute inset-x-0 top-0 bottom-5 flex flex-col justify-between">
            {[0, 1, 2].map((i) => (
              <div key={i} className="border-t border-line/70" />
            ))}
          </div>
          <div
            className="absolute inset-x-0 top-0 bottom-5 flex items-end gap-[2px]"
            onMouseLeave={() => setHover(null)}
          >
            {data.map((d, i) => (
              <button
                key={d.day}
                type="button"
                aria-label={`${label.format(dateOf(d.day))}: ${a.activityTip(d.people, d.sessions, d.actions)}`}
                onMouseEnter={() => setHover(i)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                className="group relative flex h-full flex-1 items-end outline-none"
              >
                <span
                  className="w-full rounded-t-[4px] transition-opacity"
                  style={{
                    height: `${(d.people / top) * 100}%`,
                    minHeight: d.people > 0 ? 3 : 0,
                    backgroundColor: BAR,
                    opacity: hover === null || hover === i ? 1 : 0.45,
                  }}
                />
              </button>
            ))}
          </div>
          {/* X ekseni etiketleri: ilk, orta, son */}
          <div className="absolute inset-x-0 bottom-0 flex justify-between text-[10px] text-muted">
            <span>{label.format(dateOf(data[0].day))}</span>
            <span>
              {label.format(dateOf(data[Math.floor(data.length / 2)].day))}
            </span>
            <span>{label.format(dateOf(data[data.length - 1].day))}</span>
          </div>
          {hover !== null && (
            <div
              role="tooltip"
              className="pointer-events-none absolute -top-2 z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs shadow-sm"
              style={{ left: `${((hover + 0.5) / data.length) * 100}%` }}
            >
              <p className="font-semibold">
                {label.format(dateOf(data[hover].day))}
              </p>
              <p className="text-muted">
                {a.activityTip(
                  data[hover].people,
                  data[hover].sessions,
                  data[hover].actions,
                )}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Ekran okuyucular ve rapor için tablo görünümü */}
      <table className="sr-only">
        <caption>{a.activity}</caption>
        <thead>
          <tr>
            <th>{a.day}</th>
            <th>{a.people}</th>
            <th>{a.sessions}</th>
            <th>{a.actions}</th>
          </tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.day}>
              <td>{d.day}</td>
              <td>{d.people}</td>
              <td>{d.sessions}</td>
              <td>{d.actions}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Chip({
  children,
  tone,
}: {
  children: React.ReactNode;
  tone?: "brand" | "danger";
}) {
  return (
    <span
      className={cn(
        "rounded-full px-2 py-0.5 text-[10px] font-semibold",
        tone === "brand"
          ? "bg-brand-soft text-brand"
          : tone === "danger"
            ? "bg-danger/10 text-danger"
            : "bg-line/60 text-muted",
      )}
    >
      {children}
    </span>
  );
}

function Action({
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
        "flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors disabled:opacity-50",
        danger
          ? "border-danger/30 text-danger hover:bg-danger/10"
          : "border-line hover:bg-line/40",
      )}
      {...props}
    >
      <Icon className="size-3.5" />
      {children}
    </button>
  );
}
