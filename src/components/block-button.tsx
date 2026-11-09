"use client";

import { useState } from "react";
import { Ban } from "lucide-react";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { useI18n } from "@/i18n/provider";
import { useBlocks } from "@/lib/blocks";

/** Profildeki engelle / engeli kaldır düğmesi. */
export function BlockButton({ uid, name }: { uid: string; name: string }) {
  const { t } = useI18n();
  const b = t.blocks;
  const confirm = useConfirm();
  const { blocked, block, unblock } = useBlocks();
  const [busy, setBusy] = useState(false);
  const isBlocked = blocked.has(uid);

  async function onClick() {
    if (
      !isBlocked &&
      !(await confirm({ message: b.confirm(name), confirmLabel: b.block }))
    )
      return;
    setBusy(true);
    try {
      await (isBlocked ? unblock(uid) : block(uid));
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      disabled={busy}
      onClick={onClick}
      title={isBlocked ? b.unblock : b.block}
      aria-label={isBlocked ? b.unblock : b.block}
      className={
        isBlocked
          ? "flex items-center gap-1.5 rounded-full border border-danger/40 px-3 py-1.5 text-sm font-medium text-danger hover:bg-danger/10 disabled:opacity-50"
          : "grid size-8 place-items-center rounded-full text-muted hover:bg-line/40 hover:text-danger disabled:opacity-50"
      }
    >
      <Ban className="size-4" aria-hidden />
      {isBlocked && b.unblock}
    </button>
  );
}
