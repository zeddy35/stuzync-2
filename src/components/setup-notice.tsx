"use client";

import { Alert } from "@/components/ui/alert";
import { useI18n } from "@/i18n/provider";

/** Firebase anahtarları girilmemişse geliştiriciye ne yapacağını söyler. */
export function SetupNotice() {
  const { t } = useI18n();
  return <Alert tone="info">{t.setup.notice}</Alert>;
}
