"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Trash2 } from "lucide-react";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { useAuth } from "@/contexts/auth-provider";
import { useI18n } from "@/i18n/provider";
import { authErrorMessage } from "@/lib/auth-errors";
import { deleteGroup } from "@/lib/groups";
import { hideContent, unhideContent } from "@/lib/moderation/reports";
import type { Group } from "@/lib/types";

/**
 * Moderatör: kişiyi hedef alan / uygunsuz grubu doğrudan gizler ya da siler.
 * Kurallar: moderatör kendi üniversitesindeki grubun sadece "hidden" alanını
 * değiştirebilir ve grubu silebilir.
 */
export function GroupModeration({
  group,
  onError,
}: {
  group: Group;
  onError: (msg: string) => void;
}) {
  const { profile, isModerator } = useAuth();
  const { t } = useI18n();
  const p = t.moderation.panel;
  const confirm = useConfirm();
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  if (!profile || !isModerator || group.ownerId === profile.uid) return null;

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    try {
      await fn();
    } catch (err) {
      onError(authErrorMessage(err, t));
    } finally {
      setBusy(false);
    }
  }

  const btn =
    "grid size-8 place-items-center rounded-lg text-muted disabled:opacity-50";

  return (
    <>
      <button
        type="button"
        disabled={busy}
        title={group.hidden ? p.unhide : p.hide}
        aria-label={group.hidden ? p.unhide : p.hide}
        onClick={() =>
          run(() =>
            group.hidden
              ? unhideContent(`groups/${group.id}`)
              : hideContent(`groups/${group.id}`),
          )
        }
        className={`${btn} hover:bg-line/40 hover:text-foreground`}
      >
        {group.hidden ? (
          <Eye className="size-4" aria-hidden />
        ) : (
          <EyeOff className="size-4" aria-hidden />
        )}
      </button>
      <button
        type="button"
        disabled={busy}
        title={p.remove}
        aria-label={p.remove}
        onClick={async () => {
          if (
            !(await confirm({
              message: t.groups.manage.deleteConfirm(group.name),
              confirmLabel: t.groups.manage.deleteGroup,
            }))
          )
            return;
          await run(async () => {
            await deleteGroup(group.id);
            router.replace("/groups");
          });
        }}
        className={`${btn} hover:bg-danger/10 hover:text-danger`}
      >
        <Trash2 className="size-4" aria-hidden />
      </button>
    </>
  );
}
