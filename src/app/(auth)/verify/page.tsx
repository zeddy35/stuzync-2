"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { sendEmailVerification } from "firebase/auth";
import { MailCheck } from "lucide-react";
import { useAuth } from "@/contexts/auth-provider";
import { useI18n } from "@/i18n/provider";
import { authErrorMessage } from "@/lib/auth-errors";
import { firebaseAuth } from "@/lib/firebase/client";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";

export default function VerifyEmailPage() {
  const router = useRouter();
  const { user, loading, refreshProfile, logout } = useAuth();
  const { t, locale } = useI18n();
  const s = t.auth.verify;
  const [message, setMessage] = useState<{
    tone: "danger" | "success";
    text: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (loading) return;
    if (!user) router.replace("/login");
    else if (user.emailVerified) router.replace("/feed");
  }, [user, loading, router]);

  // Kullanıcı bağlantıya başka sekmede/telefonda tıklarsa, butona basmasına gerek kalmadan
  // 5 saniyede bir sessizce kontrol et. Sekme gizliyken boşuna istek atma.
  useEffect(() => {
    if (!user || user.emailVerified) return;
    const id = window.setInterval(async () => {
      if (document.visibilityState !== "visible") return;
      const current = firebaseAuth().currentUser;
      if (!current) return;
      try {
        await current.reload();
        if (current.emailVerified) {
          window.clearInterval(id);
          await refreshProfile();
          router.replace("/feed");
        }
      } catch {
        // Ağ hatası: bir sonraki denemede tekrar dene.
      }
    }, 5000);
    return () => window.clearInterval(id);
  }, [user, refreshProfile, router]);

  async function onCheck() {
    setBusy(true);
    setMessage(null);
    try {
      await refreshProfile();
      if (firebaseAuth().currentUser?.emailVerified) {
        router.replace("/feed");
        return;
      }
      setMessage({ tone: "danger", text: s.notYet });
    } catch (err) {
      setMessage({ tone: "danger", text: authErrorMessage(err, t) });
    } finally {
      setBusy(false);
    }
  }

  async function onResend() {
    if (!user) return;
    setBusy(true);
    setMessage(null);
    try {
      firebaseAuth().languageCode = locale;
      await sendEmailVerification(user, {
        url: `${window.location.origin}/feed`,
      });
      setMessage({ tone: "success", text: s.resent });
    } catch (err) {
      setMessage({ tone: "danger", text: authErrorMessage(err, t) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-center text-center">
      <MailCheck className="size-12 text-brand" aria-hidden />
      <h1 className="mt-4 text-2xl font-bold">{s.title}</h1>
      <p className="mt-2 text-sm text-muted">
        {s.bodyBefore}
        <strong className="text-foreground">{user?.email}</strong>
        {s.bodyAfter}
      </p>

      <div className="mt-6 flex w-full flex-col gap-3">
        {message && <Alert tone={message.tone}>{message.text}</Alert>}
        <Button onClick={onCheck} disabled={busy}>
          {s.check}
        </Button>
        <Button variant="secondary" onClick={onResend} disabled={busy}>
          {s.resend}
        </Button>
        <Button
          variant="ghost"
          onClick={async () => {
            await logout();
            router.replace("/login");
          }}
        >
          {s.switchAccount}
        </Button>
      </div>
    </div>
  );
}
