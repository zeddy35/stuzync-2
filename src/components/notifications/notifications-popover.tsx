"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Bell } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { markAllRead, useNotifications } from "@/lib/notifications";
import { NotificationItem } from "@/components/notifications/notification-item";
import { cn } from "@/lib/cn";

/** Zil: tıklayınca son bildirimler açılır, en altta "Tümünü gör". */
export function NotificationsPopover({ uid }: { uid: string | undefined }) {
  const { t } = useI18n();
  const n = t.notifications;
  const { items, unread } = useNotifications(uid);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  // Sayfa değişince ve dışarı tıklanınca kapan
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // Açıldıktan kısa süre sonra okundu say (yeniler önce vurgulu görünsün)
  useEffect(() => {
    if (!open || !uid || !items?.some((x) => !x.read)) return;
    const id = setTimeout(() => void markAllRead(uid, items), 2500);
    return () => clearTimeout(id);
  }, [open, uid, items]);

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        aria-label={`${t.nav.notifications}${unread ? ` (${unread})` : ""}`}
        aria-expanded={open}
        title={t.nav.notifications}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "relative grid size-9 place-items-center rounded-lg transition-colors",
          open || pathname.startsWith("/notifications")
            ? "bg-brand-soft text-brand"
            : "text-muted hover:bg-line/40 hover:text-foreground",
        )}
      >
        <Bell className="size-4" aria-hidden />
        {unread > 0 && (
          <span className="absolute right-0.5 top-0.5 grid min-w-4 place-items-center rounded-full bg-danger px-1 text-[10px] font-bold leading-4 text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && uid && (
        <div className="fixed inset-x-3 top-16 z-40 overflow-hidden rounded-2xl border border-line bg-surface shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <p className="font-semibold">{n.title}</p>
            {unread > 0 && (
              <button
                type="button"
                onClick={() => items && void markAllRead(uid, items)}
                className="text-xs font-medium text-brand hover:underline"
              >
                {n.markAll}
              </button>
            )}
          </div>
          <div className="max-h-[min(60vh,440px)] overflow-y-auto">
            {items === null ? (
              <p className="p-4 text-sm text-muted">{t.common.loading}</p>
            ) : items.length === 0 ? (
              <p className="p-6 text-center text-sm text-muted">{n.empty}</p>
            ) : (
              <ul className="divide-y divide-line">
                {items.slice(0, 8).map((x) => (
                  <NotificationItem
                    key={x.id}
                    x={x}
                    uid={uid}
                    compact
                    onNavigate={() => setOpen(false)}
                  />
                ))}
              </ul>
            )}
          </div>
          <Link
            href="/notifications"
            className="block border-t border-line px-4 py-3 text-center text-sm font-semibold text-brand hover:bg-brand-soft/50"
          >
            {n.seeAll}
          </Link>
        </div>
      )}
    </div>
  );
}
