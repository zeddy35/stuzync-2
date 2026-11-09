"use client";

import Link from "next/link";

import { checkAll } from "@/lib/moderation/word-filter";
import { useState, type FormEvent } from "react";
import { updateProfile } from "firebase/auth";
import { deleteField, doc, updateDoc } from "firebase/firestore";
import { ShieldCheck, UserRound } from "lucide-react";
import { useAuth } from "@/contexts/auth-provider";
import { nameSearchKeys } from "@/lib/search-keys";
import { useI18n } from "@/i18n/provider";
import { firebaseAuth, firestore } from "@/lib/firebase/client";
import { authErrorMessage } from "@/lib/auth-errors";
import { universityName } from "@/lib/edu";
import type { UserProfile } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Alert } from "@/components/ui/alert";

export function ProfileForm({ profile }: { profile: UserProfile }) {
  const { refreshProfile, user } = useAuth();
  const { t } = useI18n();
  const s = t.settings;
  const [name, setName] = useState(profile.displayName);
  const [department, setDepartment] = useState(profile.department ?? "");
  const [headline, setHeadline] = useState(profile.headline ?? "");
  const [classYear, setClassYear] = useState<string>(
    profile.classYear ? String(profile.classYear) : "",
  );
  const [consent, setConsent] = useState(profile.researchConsent);
  const [status, setStatus] = useState<{
    tone: "danger" | "success";
    text: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);

  async function save() {
    setStatus(null);
    const cleanName = name.trim();
    if (cleanName.length < 2 || cleanName.length > 80) {
      setStatus({ tone: "danger", text: s.errName });
      return;
    }
    if (!checkAll(cleanName, department, headline).ok) {
      setStatus({ tone: "danger", text: t.moderation.blocked });
      return;
    }
    setBusy(true);
    try {
      const dept = department.trim();
      await updateDoc(doc(firestore(), "users", profile.uid), {
        displayName: cleanName,
        searchKeys: nameSearchKeys(cleanName),
        department: dept ? dept.slice(0, 120) : deleteField(),
        headline: headline.trim()
          ? headline.trim().slice(0, 100)
          : deleteField(),
        classYear: classYear ? Number(classYear) : deleteField(),
        researchConsent: consent,
      });
      const user = firebaseAuth().currentUser;
      if (user && user.displayName !== cleanName)
        await updateProfile(user, { displayName: cleanName });
      await refreshProfile();
      setStatus({ tone: "success", text: s.saved });
    } catch (err) {
      setStatus({ tone: "danger", text: authErrorMessage(err, t) });
    } finally {
      setBusy(false);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void save();
  }

  // Onay anahtarı anında ve tek başına kaydedilir: ad alanı geçersizken bile
  // kullanıcı onayını geri çekebilmeli. Hata olursa anahtar eski haline döner.
  async function onConsentChange(value: boolean) {
    setConsent(value);
    setStatus(null);
    setBusy(true);
    try {
      await updateDoc(doc(firestore(), "users", profile.uid), {
        researchConsent: value,
      });
      await refreshProfile();
      setStatus({ tone: "success", text: s.saved });
    } catch (err) {
      setConsent(!value);
      setStatus({ tone: "danger", text: authErrorMessage(err, t) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <section className="mt-6 rounded-2xl border border-line bg-surface p-5">
        <div className="flex items-center gap-2">
          <UserRound className="size-5 text-brand" aria-hidden />
          <h2 className="font-semibold">{s.profile}</h2>
        </div>
        <p className="mt-1 text-sm text-muted">
          {s.email}: {user?.email ?? ""} · {universityName(profile.university)}
        </p>

        <form onSubmit={onSubmit} className="mt-4 flex flex-col gap-4">
          <Field
            label={s.nameLabel}
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={80}
            disabled={!!profile.nameLocked}
          />
          {profile.nameLocked && (
            <p className="-mt-2 text-xs text-muted">
              {t.moderation.nameFix.lockedNotice}
            </p>
          )}
          <Field
            label={s.headlineLabel}
            placeholder={s.headlinePlaceholder}
            value={headline}
            onChange={(e) => setHeadline(e.target.value)}
            maxLength={100}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label={s.departmentLabel}
              placeholder={s.departmentPlaceholder}
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              maxLength={120}
            />
            <div className="flex flex-col gap-1.5">
              <label htmlFor="classYear" className="text-sm font-medium">
                {s.classYearLabel}
              </label>
              <select
                id="classYear"
                value={classYear}
                onChange={(e) => setClassYear(e.target.value)}
                className="h-11 rounded-xl border border-line bg-surface px-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
              >
                <option value="">{s.classYearNone}</option>
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    {s.classYearOption(n)}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {status && <Alert tone={status.tone}>{status.text}</Alert>}
          <Button type="submit" disabled={busy} className="self-start">
            {busy ? s.saving : s.save}
          </Button>
        </form>
      </section>

      <section className="mt-6 rounded-2xl border border-line bg-surface p-5">
        <div className="flex items-center gap-2">
          <ShieldCheck className="size-5 text-brand" aria-hidden />
          <h2 className="font-semibold">{s.privacy}</h2>
        </div>
        <label className="mt-4 flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            role="switch"
            checked={consent}
            disabled={busy}
            onChange={(e) => onConsentChange(e.target.checked)}
            className="peer sr-only"
          />
          <span
            aria-hidden
            className="relative mt-0.5 h-6 w-11 shrink-0 rounded-full bg-line transition-colors peer-checked:bg-brand peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand after:absolute after:left-0.5 after:top-0.5 after:size-5 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:after:translate-x-5"
          />
          <span>
            <span className="block text-sm font-medium">{s.consentLabel}</span>
            <span className="mt-1 block text-sm text-muted">
              {s.consentHelp}
            </span>
          </span>
        </label>
        <p className="mt-4 flex gap-4 text-xs">
          <Link
            href="/privacy"
            className="font-medium text-brand hover:underline"
          >
            {t.common.privacy}
          </Link>
          <Link
            href="/terms"
            className="font-medium text-brand hover:underline"
          >
            {t.common.terms}
          </Link>
        </p>
      </section>
    </>
  );
}
