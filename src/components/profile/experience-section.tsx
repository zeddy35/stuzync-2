"use client";

import { useConfirm } from "@/components/ui/confirm-dialog";
import { useEffect, useState, type FormEvent } from "react";
import { onSnapshot, orderBy, query } from "firebase/firestore";
import { Briefcase, Pencil, Plus, Trash2 } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { authErrorMessage } from "@/lib/auth-errors";
import {
  deleteExperience,
  duration,
  EXP_MAX,
  experiencesRef,
  formatMonth,
  saveExperience,
  sortExperiences,
  toExperience,
} from "@/lib/experiences";
import { checkAll } from "@/lib/moderation/word-filter";
import type { Experience } from "@/lib/types";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const thisMonth = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};

/** LinkedIn tarzı deneyim listesi. editable ise ekle / düzenle / sil. */
export function ExperienceSection({
  uid,
  editable = false,
}: {
  uid: string;
  editable?: boolean;
}) {
  const { t, locale } = useI18n();
  const p = t.profilePage;
  const confirm = useConfirm();
  const [items, setItems] = useState<Experience[] | null>(null);
  const [editing, setEditing] = useState<Experience | "new" | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(
    () =>
      onSnapshot(
        query(experiencesRef(uid), orderBy("start", "desc")),
        (s) => setItems(sortExperiences(s.docs.map(toExperience))),
        () => setItems([]),
      ),
    [uid],
  );

  async function remove(e: Experience) {
    if (!(await confirm(p.removeConfirm))) return;
    try {
      await deleteExperience(uid, e.id);
    } catch (err) {
      setError(authErrorMessage(err, t));
    }
  }

  return (
    <section
      id="experiences"
      className="rounded-2xl border border-line bg-surface p-5"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-semibold">{p.experiences}</h2>
        {editable && editing === null && (items?.length ?? 0) < EXP_MAX && (
          <button
            type="button"
            onClick={() => setEditing("new")}
            className="flex items-center gap-1 rounded-full border border-brand px-3 py-1 text-xs font-semibold text-brand hover:bg-brand-soft"
          >
            <Plus className="size-3.5" aria-hidden />
            {p.add}
          </button>
        )}
      </div>
      {editable && <p className="mt-1 text-xs text-muted">{p.hint}</p>}
      {error && (
        <div className="mt-3">
          <Alert>{error}</Alert>
        </div>
      )}

      {editing !== null && (
        <ExperienceForm
          initial={editing === "new" ? null : editing}
          onCancel={() => setEditing(null)}
          onSave={async (data) => {
            await saveExperience(
              uid,
              data,
              editing === "new" ? undefined : editing.id,
            );
            setEditing(null);
          }}
        />
      )}

      {items === null ? (
        <p className="mt-3 text-sm text-muted">{t.common.loading}</p>
      ) : items.length === 0 ? (
        editing === null && (
          <p className="mt-3 text-sm text-muted">{p.noExperiences}</p>
        )
      ) : (
        <ol className="mt-4 flex flex-col">
          {items.map((e, i) => (
            <li key={e.id} className="flex gap-3">
              {/* Zaman çizelgesi */}
              <div className="flex flex-col items-center">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft">
                  <Briefcase className="size-4 text-brand" aria-hidden />
                </span>
                {i < items.length - 1 && (
                  <span className="my-1 w-px flex-1 bg-line" />
                )}
              </div>
              <div className="min-w-0 flex-1 pb-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold leading-tight">{e.role}</p>
                    <p className="text-sm">{e.org}</p>
                    <p className="mt-0.5 text-xs text-muted">
                      {formatMonth(e.start, locale)} –{" "}
                      {e.end ? formatMonth(e.end, locale) : p.present}
                      {" · "}
                      {duration(e.start, e.end, locale)}
                    </p>
                  </div>
                  {editable && editing === null && (
                    <div className="flex shrink-0 gap-1">
                      <button
                        type="button"
                        aria-label={p.editExp}
                        onClick={() => setEditing(e)}
                        className="grid size-8 place-items-center rounded-lg text-muted hover:bg-line/40"
                      >
                        <Pencil className="size-4" aria-hidden />
                      </button>
                      <button
                        type="button"
                        aria-label={p.remove}
                        onClick={() => remove(e)}
                        className="grid size-8 place-items-center rounded-lg text-muted hover:bg-danger/10 hover:text-danger"
                      >
                        <Trash2 className="size-4" aria-hidden />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function ExperienceForm({
  initial,
  onSave,
  onCancel,
}: {
  initial: Experience | null;
  onSave: (e: Omit<Experience, "id">) => Promise<void>;
  onCancel: () => void;
}) {
  const { t } = useI18n();
  const p = t.profilePage;
  const [org, setOrg] = useState(initial?.org ?? "");
  const [role, setRole] = useState(initial?.role ?? "");
  const [start, setStart] = useState(initial?.start ?? thisMonth());
  const [end, setEnd] = useState(initial?.end ?? thisMonth());
  const [current, setCurrent] = useState(initial ? initial.end === null : true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!org.trim() || !role.trim()) return setError(p.errRequired);
    if (!MONTH.test(start) || (!current && !MONTH.test(end)))
      return setError(p.errDates);
    if (!current && end < start) return setError(p.errDates);
    if (!checkAll(org, role).ok) return setError(t.moderation.blocked);
    setBusy(true);
    try {
      await onSave({
        org: org.trim().slice(0, 80),
        role: role.trim().slice(0, 80),
        start,
        end: current ? null : end,
      });
    } catch (err) {
      setError(authErrorMessage(err, t));
    } finally {
      setBusy(false);
    }
  }

  const monthCls =
    "h-11 w-full rounded-xl border border-line bg-surface px-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 disabled:opacity-50";

  return (
    <form
      onSubmit={submit}
      className="mt-4 flex flex-col gap-3 rounded-xl border border-line bg-background p-4"
    >
      <Field
        label={p.org}
        placeholder={p.orgPlaceholder}
        value={org}
        onChange={(e) => setOrg(e.target.value)}
        maxLength={80}
      />
      <Field
        label={p.role}
        placeholder={p.rolePlaceholder}
        value={role}
        onChange={(e) => setRole(e.target.value)}
        maxLength={80}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {p.start}
          <input
            type="month"
            value={start}
            max={thisMonth()}
            onChange={(e) => setStart(e.target.value)}
            placeholder="2026-09"
            className={monthCls}
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          {p.end}
          <input
            type="month"
            value={current ? "" : end}
            disabled={current}
            onChange={(e) => setEnd(e.target.value)}
            placeholder="2027-06"
            className={monthCls}
          />
        </label>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={current}
          onChange={(e) => setCurrent(e.target.checked)}
          className="size-4 accent-[var(--brand)]"
        />
        {p.current}
      </label>
      {error && <Alert>{error}</Alert>}
      <div className="flex gap-2">
        <Button type="submit" disabled={busy} className="h-9 px-4">
          {p.save}
        </Button>
        <button
          type="button"
          onClick={onCancel}
          className="h-9 rounded-lg border border-line px-4 text-sm font-medium hover:bg-line/40"
        >
          {p.cancel}
        </button>
      </div>
    </form>
  );
}
