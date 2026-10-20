"use client";

import { BadgeCheck } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { useUserMeta } from "@/lib/user-photos";

/** "StuZync ekibi" rozeti. official alanı sadece Firebase Console'dan verilebilir. */
export function OfficialBadge({
  uid,
  official,
}: {
  uid?: string;
  official?: boolean;
}) {
  const { t } = useI18n();
  const meta = useUserMeta(official === undefined ? uid : undefined);
  if (!(official ?? meta.official)) return null;
  return (
    <span
      title={t.feed.official}
      className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-brand-soft px-1.5 py-0.5 text-[10px] font-semibold text-brand"
    >
      <BadgeCheck className="size-3" aria-hidden />
      {t.feed.official}
    </span>
  );
}
