"use client";

import Link from "next/link";
import { Suspense, useEffect, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  applyActionCode,
  checkActionCode,
  confirmPasswordReset,
  verifyPasswordResetCode,
} from "firebase/auth";
import { CheckCircle2, KeyRound, MailCheck, TriangleAlert } from "lucide-react";
import { useAuth } from "@/contexts/auth-provider";
import { useI18n } from "@/i18n/provider";
import { firebaseAuth } from "@/lib/firebase/client";
import { authErrorMessage } from "@/lib/auth-errors";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Alert } from "@/components/ui/alert";
import { SplashScreen } from "@/components/splash-screen";

/**
 * Firebase e-posta işlemleri için StuZync'in kendi sayfası
 * (Firebase Console > Authentication > Templates > "Customize action URL" = /auth/action).
 * mode: verifyEmail | resetPassword | recoverEmail
 */
export default function ActionPage() {
  return (
    <Suspense fallback={<SplashScreen inline />}>
      <ActionHandler />
    </Suspense>
  );
}

type View =
  | { kind: "loading" }
  | { kind: "verified" }
  | { kind: "reset"; email: string }
  | { kind: "resetDone" }
  | { kind: "recovered" }
  | { kind: "invalid" };

function ActionHandler() {
  const params = useSearchParams();
  const router = useRouter();
  const { t } = useI18n();
  const { refreshProfile } = useAuth();
  const a = t.auth.action;
  const mode = params.get("mode");
  const code = params.get("oobCode") ?? "";
  const [view, setView] = useState<View>({ kind: "loading" });

  useEffect(() => {
    let alive = true;
    const go = (v: View) => alive && setView(v);
    (async () => {
      try {
        const auth = firebaseAuth();
        if (!code) throw new Error("no-code");
        if (mode === "verifyEmail") {
          await applyActionCode(auth, code);
          // Bu tarayıcıda giriş yapılmışsa doğrulama durumunu hemen tazele
          if (auth.currentUser) await refreshProfile().catch(() => {});
          go({ kind: "verified" });
        } else if (mode === "resetPassword") {
          go({
            kind: "reset",
            email: await verifyPasswordResetCode(auth, code),
          });
        } else if (mode === "recoverEmail") {
          await checkActionCode(auth, code);
          await applyActionCode(auth, code);
          go({ kind: "recovered" });
        } else {
          go({ kind: "invalid" });
        }
      } catch {
        go({ kind: "invalid" });
      }
    })();
    return () => {
      alive = false;
    };
  }, [mode, code, refreshProfile]);

  if (view.kind === "loading")
    return <SplashScreen inline label={a.checking} />;

  if (view.kind === "reset")
    return (
      <ResetForm
        code={code}
        email={view.email}
        onDone={() => setView({ kind: "resetDone" })}
      />
    );

  const screens = {
    verified: {
      icon: MailCheck,
      tone: "brand",
      title: a.verifiedTitle,
      text: a.verifiedText,
      action: (
        <Button
          className="w-full"
          onClick={() =>
            router.replace(firebaseAuth().currentUser ? "/feed" : "/login")
          }
        >
          {a.continue}
        </Button>
      ),
    },
    resetDone: {
      icon: CheckCircle2,
      tone: "brand",
      title: a.resetDoneTitle,
      text: a.resetDoneText,
      action: (
        <Button className="w-full" onClick={() => router.replace("/login")}>
          {a.login}
        </Button>
      ),
    },
    recovered: {
      icon: KeyRound,
      tone: "brand",
      title: a.recoveredTitle,
      text: a.recoveredText,
      action: (
        <Button className="w-full" onClick={() => router.replace("/login")}>
          {a.login}
        </Button>
      ),
    },
    invalid: {
      icon: TriangleAlert,
      tone: "danger",
      title: a.invalidTitle,
      text: a.invalidText,
      action: (
        <div className="flex flex-col gap-2">
          <Button
            className="w-full"
            onClick={() =>
              router.replace(mode === "resetPassword" ? "/login" : "/verify")
            }
          >
            {a.newLink}
          </Button>
          <Link
            href="/"
            className="text-center text-sm font-medium text-muted hover:text-brand"
          >
            {a.backHome}
          </Link>
        </div>
      ),
    },
  } as const;
  const sc = screens[view.kind];
  const Icon = sc.icon;

  return (
    <div className="flex flex-col items-center text-center">
      <span
        className={
          sc.tone === "danger"
            ? "grid size-14 place-items-center rounded-2xl bg-danger/10 text-danger"
            : "grid size-14 place-items-center rounded-2xl bg-brand-soft text-brand"
        }
      >
        <Icon className="size-7" aria-hidden />
      </span>
      <h1 className="mt-4 text-xl font-bold">{sc.title}</h1>
      <p className="mt-2 text-sm text-muted">{sc.text}</p>
      <div className="mt-6 w-full">{sc.action}</div>
    </div>
  );
}

function ResetForm({
  code,
  email,
  onDone,
}: {
  code: string;
  email: string;
  onDone: () => void;
}) {
  const { t } = useI18n();
  const a = t.auth.action;
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (pw.length < 8) return setError(a.tooShort);
    if (pw !== pw2) return setError(a.mismatch);
    setBusy(true);
    try {
      await confirmPasswordReset(firebaseAuth(), code, pw);
      onDone();
    } catch (err) {
      setError(authErrorMessage(err, t));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div>
        <span className="grid size-12 place-items-center rounded-2xl bg-brand-soft text-brand">
          <KeyRound className="size-6" aria-hidden />
        </span>
        <h1 className="mt-4 text-xl font-bold">{a.resetTitle}</h1>
        <p className="mt-1 text-sm text-muted">{a.resetFor(email)}</p>
      </div>
      <Field
        label={a.newPassword}
        type="password"
        autoComplete="new-password"
        value={pw}
        onChange={(e) => setPw(e.target.value)}
        minLength={8}
        required
      />
      <Field
        label={a.newPasswordAgain}
        type="password"
        autoComplete="new-password"
        value={pw2}
        onChange={(e) => setPw2(e.target.value)}
        minLength={8}
        required
      />
      {error && <Alert>{error}</Alert>}
      <Button type="submit" disabled={busy}>
        {busy ? a.saving : a.save}
      </Button>
    </form>
  );
}
