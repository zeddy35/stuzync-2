"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
} from "firebase/auth";
import { firebaseAuth } from "@/lib/firebase/client";
import { authErrorMessage } from "@/lib/auth-errors";
import { useAuth } from "@/contexts/auth-provider";
import { useI18n } from "@/i18n/provider";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Alert } from "@/components/ui/alert";
import { SetupNotice } from "@/components/setup-notice";

export default function LoginPage() {
  const router = useRouter();
  const { configured } = useAuth();
  const { t, locale } = useI18n();
  const s = t.auth.login;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setSubmitting(true);
    try {
      const cred = await signInWithEmailAndPassword(
        firebaseAuth(),
        email.trim().toLowerCase(),
        password,
      );
      router.replace(cred.user.emailVerified ? "/feed" : "/verify");
    } catch (err) {
      setError(authErrorMessage(err, t));
    } finally {
      setSubmitting(false);
    }
  }

  async function onForgot() {
    setError(null);
    setInfo(null);
    if (!email) return setError(s.forgotNeedEmail);
    try {
      const auth = firebaseAuth();
      auth.languageCode = locale;
      await sendPasswordResetEmail(auth, email.trim().toLowerCase(), {
        url: `${window.location.origin}/login`,
      });
      setInfo(s.resetSent);
    } catch (err) {
      setError(authErrorMessage(err, t));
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

      <form onSubmit={onSubmit} className="mt-6 flex flex-col gap-4">
        <Field
          label={t.auth.emailLabel}
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <Field
          label={t.auth.passwordLabel}
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        <button
          type="button"
          onClick={onForgot}
          className="self-end text-sm font-medium text-brand hover:underline"
        >
          {s.forgot}
        </button>

        {error && <Alert>{error}</Alert>}
        {info && <Alert tone="success">{info}</Alert>}

        <Button type="submit" disabled={submitting || !configured}>
          {submitting ? s.submitting : s.submit}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-muted">
        {s.noAccount}{" "}
        <Link
          href="/register"
          className="font-semibold text-brand hover:underline"
        >
          {s.toRegister}
        </Link>
      </p>
    </>
  );
}
