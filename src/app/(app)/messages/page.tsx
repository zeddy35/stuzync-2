"use client";

import { Lock, MessagesSquare } from "lucide-react";
import { useAuth } from "@/contexts/auth-provider";
import { useI18n } from "@/i18n/provider";
import { useConversations } from "@/lib/dm";
import { ConversationRow } from "@/components/messaging/conversation-row";

export default function MessagesPage() {
  const { profile } = useAuth();
  const { t } = useI18n();
  const d = t.dm;
  const items = useConversations(profile?.uid);
  // Henüz mesaj yazılmamış (sadece açılmış) konuşmaları gösterme
  const list = (items ?? []).filter((c) => c.lastSender);

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="flex items-center gap-2 text-2xl font-bold">
        <MessagesSquare className="size-6 text-brand" aria-hidden />
        {d.title}
      </h1>
      <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
        <Lock className="size-3.5" aria-hidden />
        {d.privacy}
      </p>

      <div className="mt-6 overflow-hidden rounded-2xl border border-line bg-surface">
        {items === null || !profile ? (
          <p className="p-6 text-sm text-muted">{t.common.loading}</p>
        ) : list.length === 0 ? (
          <p className="p-6 text-center text-sm text-muted">{d.empty}</p>
        ) : (
          <ul className="divide-y divide-line">
            {list.map((c) => (
              <ConversationRow key={c.id} c={c} me={profile.uid} />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
