"use client";

import { useEffect } from "react";
import { useI18n } from "@/i18n/provider";
import { StatusPage } from "@/components/status-page";
import { Button } from "@/components/ui/button";
import { logClientError } from "@/lib/error-log";

/** Sayfa içinde yakalanmayan hatalar için kullanıcı dostu ekran. */
export default function ErrorPage({
  error,
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  const { t } = useI18n();

  useEffect(() => {
    console.error(error);
    logClientError(error);
  }, [error]);

  return (
    <StatusPage
      code=":("
      title={t.errorPage.errorTitle}
      text={t.errorPage.errorText}
      homeLabel={t.errorPage.home}
      action={
        <Button onClick={reset} className="h-10">
          {t.errorPage.retry}
        </Button>
      }
    />
  );
}
