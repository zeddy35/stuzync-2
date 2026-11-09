"use client";

import { checkText } from "@/lib/moderation/word-filter";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  updateProfile,
} from "firebase/auth";
import { doc, serverTimestamp, writeBatch } from "firebase/firestore";
import { nameSearchKeys } from "@/lib/search-keys";
import { firebaseAuth, firestore } from "@/lib/firebase/client";
import { LEGAL } from "@/lib/legal";
import {
  isEduTrEmail,
  universityKeyFromEmail,
  universityName,
} from "@/lib/edu";
import { authErrorMessage } from "@/lib/auth-errors";
import { useAuth } from "@/contexts/auth-provider";
import { useI18n } from "@/i18n/provider";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Alert } from "@/components/ui/alert";
import { SetupNotice } from "@/components/setup-notice";

export default function RegisterPage() {
  const router = useRouter();
  const { configured } = useAuth();
  const { t, locale } = useI18n();
  const s = t.auth.register;
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [consent, setConsent] = useState(false);
  const [terms, setTerms] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const emailTouched = email.length > 0;
  const emailValid = isEduTrEmail(email);
  const uniKey = universityKeyFromEmail(email);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (name.trim().length < 2) return setError(s.errName);
    if (!checkText(name).ok) return setError(t.moderation.blocked);
    if (!emailValid) return setError(s.errEmail);
    if (password.length < 8) return setError(s.errPassword);
    if (!terms) return setError(s.errTerms);

    setSubmitting(true);
    try {
      const normalizedEmail = email.trim().toLowerCase();
      const auth = firebaseAuth();
      // Doğrulama e-postası kullanıcının seçtiği dilde gönderilir.
      auth.languageCode = locale;
      const cred = await createUserWithEmailAndPassword(
        auth,
        normalizedEmail,
        password,
      );
      await updateProfile(cred.user, { displayName: name.trim() });

      // E-posta profilde değil, sadece sahibinin (ve moderatörün) okuyabildiği gizli belgede.
      const batch = writeBatch(firestore());
      batch.set(doc(firestore(), "users", cred.user.uid), {
        uid: cred.user.uid,
        displayName: name.trim(),
        searchKeys: nameSearchKeys(name.trim()),
        university: universityKeyFromEmail(normalizedEmail),
        researchConsent: consent,
        termsVersion: LEGAL.version,
        termsAcceptedAt: serverTimestamp(),
        createdAt: serverTimestamp(),
      });
      batch.set(
        doc(firestore(), "users", cred.user.uid, "private", "account"),
        {
          email: normalizedEmail,
        },
      );
      await batch.commit();

      await sendEmailVerification(cred.user, {
        url: `${window.location.origin}/feed`,
      });
      router.replace("/verify");
    } catch (err) {
      setError(authErrorMessage(err, t));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <h1 className="text-2xl font-bold">{s.title}</h1>
      <p className="mt-1 text-sm text-muted">{s.subtitle}</p>

      {!configured && (
        <div className="mt-5">
          <SetupNotice />
        </div>
      )}

      <form onSubmit={onSubmit} className="mt-6 flex flex-col gap-4" noValidate>
        <Field
          label={s.nameLabel}
          autoComplete="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
        <Field
          label={t.auth.emailLabel}
          type="email"
          autoComplete="email"
          placeholder={s.emailPlaceholder}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={emailTouched && !emailValid ? t.auth.eduOnly : undefined}
          hint={uniKey ? universityName(uniKey) : t.auth.eduOnly}
          required
        />
        <Field
          label={t.auth.passwordLabel}
          type="password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          hint={s.passwordHint}
          required
        />

        <label className="flex items-start gap-3 rounded-xl border border-line p-3 text-sm">
          <input
            type="checkbox"
            className="mt-0.5 size-4 accent-[var(--brand)]"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
          />
          <span className="text-muted">
            {s.consentBefore}{" "}
            <strong className="text-foreground">{s.consentStrong}</strong>{" "}
            {s.consentAfter}
          </span>
        </label>

        <label className="flex items-start gap-3 rounded-xl border border-line p-3 text-sm">
          <input
            type="checkbox"
            required
            className="mt-0.5 size-4 accent-[var(--brand)]"
            checked={terms}
            onChange={(e) => setTerms(e.target.checked)}
          />
          <span className="text-muted">
            <Link
              href="/terms"
              target="_blank"
              className="font-medium text-brand underline"
            >
              {s.termsLink}
            </Link>{" "}
            {s.termsAnd}{" "}
            <Link
              href="/privacy"
              target="_blank"
              className="font-medium text-brand underline"
            >
              {s.privacyLink}
            </Link>
            {s.termsAfter}
          </span>
        </label>

        <p className="text-xs text-muted">{s.safetyNotice}</p>

        {error && <Alert>{error}</Alert>}

        <Button type="submit" disabled={submitting || !configured}>
          {submitting ? s.submitting : s.submit}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-muted">
        {s.haveAccount}{" "}
        <Link
          href="/login"
          className="font-semibold text-brand hover:underline"
        >
          {s.toLogin}
        </Link>
      </p>
    </>
  );
}
