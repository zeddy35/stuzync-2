"use client";

import Link from "next/link";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import { ChevronDown, ChevronUp, MessagesSquare } from "lucide-react";
import { useAuth } from "@/contexts/auth-provider";
import { useI18n } from "@/i18n/provider";
import { isUnread, useConversations } from "@/lib/dm";
import { Avatar } from "@/components/ui/avatar";
import { ChatThread } from "@/components/messaging/chat-thread";
import { ConversationRow } from "@/components/messaging/conversation-row";

/* ---------------- Bağlam: herhangi bir yerden sohbet penceresi açmak için ---------------- */

interface DockState {
  /** Masaüstünde sağ altta açar; true dönerse açıldı (mobilde false, sayfaya gidilmeli). */
  openChat: (convId: string) => boolean;
}
const DockContext = createContext<DockState>({ openChat: () => false });
export const useMessagingDock = () => useContext(DockContext);

const MAX_WINDOWS = 2;

export function MessagingDockProvider({ children }: { children: ReactNode }) {
  const [windows, setWindows] = useState<{ id: string; minimized: boolean }[]>(
    [],
  );

  const openChat = useCallback((convId: string) => {
    if (
      typeof window === "undefined" ||
      !window.matchMedia("(min-width: 768px)").matches
    )
      return false;
    setWindows((w) => {
      const rest = w.filter((x) => x.id !== convId);
      return [{ id: convId, minimized: false }, ...rest].slice(0, MAX_WINDOWS);
    });
    return true;
  }, []);

  const value = useMemo(() => ({ openChat }), [openChat]);

  return (
    <DockContext.Provider value={value}>
      {children}
      <MessagingDock
        windows={windows}
        onToggle={(id) =>
          setWindows((w) =>
            w.map((x) => (x.id === id ? { ...x, minimized: !x.minimized } : x)),
          )
        }
        onClose={(id) => setWindows((w) => w.filter((x) => x.id !== id))}
        onOpen={openChat}
      />
    </DockContext.Provider>
  );
}

/* ---------------- Sağ alttaki mesaj kutusu (sadece masaüstü) ---------------- */

function MessagingDock({
  windows,
  onToggle,
  onClose,
  onOpen,
}: {
  windows: { id: string; minimized: boolean }[];
  onToggle: (id: string) => void;
  onClose: (id: string) => void;
  onOpen: (id: string) => boolean;
}) {
  const { profile } = useAuth();
  const { t } = useI18n();
  const d = t.dm;
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const convs = useConversations(profile?.uid);
  const list = (convs ?? []).filter((c) => c.lastSender);
  const unread = profile
    ? list.filter((c) => isUnread(c, profile.uid)).length
    : 0;

  // Mesajlar sayfasındayken kutuya gerek yok
  if (!profile || pathname.startsWith("/messages")) return null;

  return (
    <div className="pointer-events-none fixed bottom-0 right-4 z-30 hidden items-end gap-2 md:flex">
      {/* Açık sohbet pencereleri (en yeni en sağda, listenin yanında) */}
      {[...windows].reverse().map((w) => (
        <ChatThread
          key={w.id}
          convId={w.id}
          variant="dock"
          minimized={w.minimized}
          onMinimize={() => onToggle(w.id)}
          onClose={() => onClose(w.id)}
        />
      ))}

      {/* Konuşma listesi */}
      <div className="pointer-events-auto w-72 overflow-hidden rounded-t-xl border border-b-0 border-line bg-surface shadow-xl">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left hover:bg-line/30"
        >
          <span className="relative">
            <Avatar
              name={profile.displayName}
              src={profile.photoURL ?? null}
              className="size-8 text-[10px]"
            />
            <span className="absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full bg-success ring-2 ring-surface" />
          </span>
          <span className="flex-1 text-sm font-semibold">{d.title}</span>
          {unread > 0 && (
            <span className="grid min-w-5 place-items-center rounded-full bg-danger px-1.5 text-[11px] font-bold leading-5 text-white">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
          {open ? (
            <ChevronDown className="size-4 text-muted" aria-hidden />
          ) : (
            <ChevronUp className="size-4 text-muted" aria-hidden />
          )}
        </button>
        {open && (
          <div className="border-t border-line">
            <div className="max-h-[min(55vh,400px)] overflow-y-auto">
              {convs === null ? (
                <p className="p-4 text-sm text-muted">{t.common.loading}</p>
              ) : list.length === 0 ? (
                <p className="p-4 text-center text-xs text-muted">{d.empty}</p>
              ) : (
                <ul className="divide-y divide-line">
                  {list.map((c) => (
                    <ConversationRow
                      key={c.id}
                      c={c}
                      me={profile.uid}
                      compact
                      onSelect={(id) => onOpen(id)}
                    />
                  ))}
                </ul>
              )}
            </div>
            <Link
              href="/messages"
              className="flex items-center justify-center gap-1.5 border-t border-line px-3 py-2.5 text-xs font-semibold text-brand hover:bg-brand-soft/50"
            >
              <MessagesSquare className="size-3.5" aria-hidden />
              {d.seeAll}
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
