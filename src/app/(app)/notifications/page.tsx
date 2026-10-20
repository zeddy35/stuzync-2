"use client";

import { useEffect } from "react";
import { Bell } from "lucide-react";
import { useAuth } from "@/contexts/auth-provider";
import { useI18n } from "@/i18n/provider";
import { markAllRead, useNotifications } from "@/lib/notifications";
import { NotificationItem } from "@/components/notifications/notification-item";


export default function NotificationsPage() {
  const { profile } = useAuth();
  const { t } = useI18n();
  const n = t.notifications;
  const { items } = useNotifications(profile?.uid);

  // Sayfa açılınca birkaç saniye sonra hepsini okundu yap (yeni olanlar önce vurgulu görünsün)
  useEffect(() => {
    if (!profile || !items?.some((x) => !x.read)) return;
    const id = setTimeout(() => void markAllRead(profile.uid, items), 2500);
    return () => clearTimeout(id);
  }, [profile, items]);


  return (
    <div className="mx-auto max-w-2xl">
      <div className="flex items-center justify-between gap-3">
        <h1 className="flex items-center gap-2 text-2xl font-bold">
          <Bell className="size-6 text-brand" aria-hidden />
          {n.title}
        </h1>
        {profile && items?.some((x) => !x.read) && (
          <button
            type="button"
            onClick={() => markAllRead(profile.uid, items)}
            className="text-sm font-medium text-brand hover:underline"
          >
            {n.markAll}
          </button>
        )}
      </div>

      <div className="mt-6 overflow-hidden rounded-2xl border border-line bg-surface">
        {items === null ? (
          <p className="p-6 text-sm text-muted">{t.common.loading}</p>
        ) : items.length === 0 ? (
          <p className="p-8 text-center text-sm text-muted">{n.empty}</p>
        ) : (
          <ul className="divide-y divide-line">
            {items.map((x) => (
              <NotificationItem key={x.id} x={x} uid={profile!.uid} />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
