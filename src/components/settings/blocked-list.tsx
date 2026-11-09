"use client";

import Link from "next/link";
import { useState } from "react";
import { Ban } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { useBlocks } from "@/lib/blocks";
import { useUserMeta } from "@/lib/user-photos";
import { Avatar } from "@/components/ui/avatar";

/** Ayarlar: engellenen kişiler ve engeli kaldırma. */
export function BlockedList() {
  const { t } = useI18n();
  const b = t.blocks;
  const { blocked } = useBlocks();
  const list = [...blocked];

  return (
    <section className="mt-6 rounded-2xl border border-line bg-surface p-5">
      <div className="flex items-center gap-2">
        <Ban className="size-5 text-brand" aria-hidden />
        <h2 className="font-semibold">{b.settingsTitle}</h2>
      </div>
      <p className="mt-1 text-sm text-muted">{b.settingsHint}</p>
      {list.length === 0 ? (
        <p className="mt-4 text-sm text-muted">{b.settingsEmpty}</p>
      ) : (
        <ul className="mt-4 divide-y divide-line overflow-hidden rounded-xl border border-line">
          {list.map((uid) => (
            <BlockedRow key={uid} uid={uid} />
          ))}
        </ul>
      )}
    </section>
  );
}

function BlockedRow({ uid }: { uid: string }) {
  const { t } = useI18n();
  const { unblock } = useBlocks();
  const meta = useUserMeta(uid);
  const [busy, setBusy] = useState(false);
  const name = meta.displayName ?? "…";

  return (
    <li className="flex items-center gap-3 px-3 py-2.5">
      <Link href={`/profile/${uid}`} className="shrink-0">
        <Avatar name={name} src={meta.photoURL} className="size-9 text-xs" />
      </Link>
      <Link
        href={`/profile/${uid}`}
        className="min-w-0 flex-1 truncate text-sm font-semibold hover:text-brand"
      >
        {name}
      </Link>
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            await unblock(uid);
          } finally {
            setBusy(false);
          }
        }}
        className="rounded-lg border border-line px-2.5 py-1 text-xs font-medium hover:bg-line/40 disabled:opacity-50"
      >
        {t.blocks.unblock}
      </button>
    </li>
  );
}
