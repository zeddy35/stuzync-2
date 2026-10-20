"use client";

import { useI18n } from "@/i18n/provider";
import { StatusPage } from "@/components/status-page";

export default function NotFound() {
  const { t } = useI18n();
  return (
    <StatusPage
      code="404"
      title={t.errorPage.notFoundTitle}
      text={t.errorPage.notFoundText}
      homeLabel={t.errorPage.home}
    />
  );
}
