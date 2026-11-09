"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  CalendarDays,
  Gauge,
  House,
  LayoutDashboard,
  LogOut,
  Megaphone,
  MessagesSquare,
  Search,
  Settings,
  ShieldCheck,
  Users,
} from "lucide-react";
import { useAuth } from "@/contexts/auth-provider";
import { useMyGroups } from "@/hooks/use-my-groups";
import { BlockProvider } from "@/lib/blocks";
import { NotificationsPopover } from "@/components/notifications/notifications-popover";
import { MessagingDockProvider } from "@/components/messaging/messaging-dock";
import { FollowProvider } from "@/lib/follows";
import { DiscoverColumn, ProfileCard } from "@/components/feed/home-sidebars";
import { isUnread, useConversations } from "@/lib/dm";
import { useI18n } from "@/i18n/provider";
import { logResearchEvent } from "@/lib/research";
import { cn } from "@/lib/cn";
import { Logo } from "@/components/logo";
import { SplashScreen } from "@/components/splash-screen";
import { Button } from "@/components/ui/button";

/**
 * Giriş yapmış ve e-postasını doğrulamış öğrencilere özel alan.
 * Not: Bu yönlendirme yalnızca kullanıcı deneyimi içindir; asıl erişim
 * kontrolü firestore.rules içinde sunucu tarafında yapılır.
 */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, profile, loading, configured, isModerator, isAdmin, logout } =
    useAuth();
  const { t } = useI18n();
  const sessionLogged = useRef(false);
  const { groups } = useMyGroups(profile);
  const conversations = useConversations(profile?.uid);
  const unreadDm = profile
    ? (conversations ?? []).filter((c) => isUnread(c, profile.uid)).length
    : 0;

  useEffect(() => {
    if (loading) return;
    if (!configured || !user) router.replace("/login");
    else if (!user.emailVerified) router.replace("/verify");
  }, [user, loading, configured, router]);

  useEffect(() => {
    if (!user?.emailVerified || !profile || sessionLogged.current) return;
    sessionLogged.current = true;
    void logResearchEvent(user.uid, profile.researchConsent, "session_start");
  }, [user, profile]);

  if (loading || !user?.emailVerified) return <SplashScreen />;

  const nav = [
    { href: "/feed", label: t.nav.feed, icon: House },
    { href: "/groups", label: t.nav.groups, icon: Users },
    { href: "/announcements", label: t.nav.announcements, icon: Megaphone },
    { href: "/events", label: t.nav.events, icon: CalendarDays },
    { href: "/dashboard", label: t.nav.dashboard, icon: LayoutDashboard },
  ];
  const isActive = (href: string) => pathname.startsWith(href);

  return (
    <FollowProvider profile={profile}>
      <BlockProvider profile={profile}>
        <MessagingDockProvider>
          <div className="min-h-dvh">
            <header className="sticky top-0 z-20 border-b border-line bg-surface/90 backdrop-blur">
              <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
                <div className="flex items-center gap-6">
                  <Logo href="/feed" />
                  {/* Masaüstü menüsü */}
                  <nav className="hidden items-center gap-1 text-sm font-medium md:flex">
                    {nav.map((item) => (
                      <Link
                        key={item.href}
                        href={item.href}
                        className={cn(
                          "rounded-lg px-3 py-1.5 transition-colors",
                          isActive(item.href)
                            ? "bg-brand-soft text-brand"
                            : "text-muted hover:bg-line/40 hover:text-foreground",
                        )}
                      >
                        {item.label}
                      </Link>
                    ))}
                  </nav>
                </div>
                <div className="flex items-center gap-1">
                  <Link
                    href={profile ? `/profile/${profile.uid}` : "/settings"}
                    className="mr-2 hidden text-sm text-muted hover:text-brand lg:inline"
                  >
                    {profile?.displayName ?? user.email}
                  </Link>
                  <Link
                    href="/search"
                    aria-label={t.nav.search}
                    title={t.nav.search}
                    className={cn(
                      "grid size-9 place-items-center rounded-lg transition-colors",
                      isActive("/search")
                        ? "bg-brand-soft text-brand"
                        : "text-muted hover:bg-line/40 hover:text-foreground",
                    )}
                  >
                    <Search className="size-4" aria-hidden />
                  </Link>
                  <Link
                    href="/messages"
                    aria-label={`${t.nav.messages}${unreadDm ? ` (${unreadDm})` : ""}`}
                    title={t.nav.messages}
                    className={cn(
                      "relative grid size-9 place-items-center rounded-lg transition-colors md:hidden",
                      isActive("/messages")
                        ? "bg-brand-soft text-brand"
                        : "text-muted hover:bg-line/40 hover:text-foreground",
                    )}
                  >
                    <MessagesSquare className="size-4" aria-hidden />
                    {unreadDm > 0 && (
                      <span className="absolute right-0.5 top-0.5 grid min-w-4 place-items-center rounded-full bg-danger px-1 text-[10px] font-bold leading-4 text-white">
                        {unreadDm > 9 ? "9+" : unreadDm}
                      </span>
                    )}
                  </Link>
                  <NotificationsPopover
                    uid={user?.emailVerified ? user.uid : undefined}
                  />
                  {isAdmin && (
                    <Link
                      href="/admin"
                      aria-label={t.nav.admin}
                      title={t.nav.admin}
                      className={cn(
                        "grid size-9 place-items-center rounded-lg transition-colors",
                        isActive("/admin")
                          ? "bg-brand-soft text-brand"
                          : "text-muted hover:bg-line/40 hover:text-foreground",
                      )}
                    >
                      <Gauge className="size-4" aria-hidden />
                    </Link>
                  )}
                  {isModerator && (
                    <Link
                      href="/moderation"
                      aria-label={t.nav.moderation}
                      title={t.nav.moderation}
                      className={cn(
                        "grid size-9 place-items-center rounded-lg transition-colors",
                        isActive("/moderation")
                          ? "bg-brand-soft text-brand"
                          : "text-muted hover:bg-line/40 hover:text-foreground",
                      )}
                    >
                      <ShieldCheck className="size-4" aria-hidden />
                    </Link>
                  )}
                  <Link
                    href="/settings"
                    aria-label={t.nav.settings}
                    className={cn(
                      "grid size-9 place-items-center rounded-lg transition-colors",
                      isActive("/settings")
                        ? "bg-brand-soft text-brand"
                        : "text-muted hover:bg-line/40 hover:text-foreground",
                    )}
                  >
                    <Settings className="size-4" aria-hidden />
                  </Link>
                  <Button
                    variant="ghost"
                    className="h-9 px-2.5"
                    aria-label={t.common.logout}
                    onClick={async () => {
                      await logout();
                      router.replace("/");
                    }}
                  >
                    <LogOut className="size-4" aria-hidden />
                  </Button>
                </div>
              </div>
            </header>

            {/* LinkedIn düzeni: solda kompakt profil, ortada sayfa, sağda keşif (geniş ekranlarda) */}
            <main className="mx-auto grid max-w-7xl items-start gap-5 px-4 pb-28 pt-6 sm:px-6 md:pb-16 md:pt-8 lg:grid-cols-[210px_minmax(0,1fr)] xl:grid-cols-[210px_minmax(0,1fr)_270px]">
              {profile && (
                <aside className="sticky top-24 hidden max-h-[calc(100dvh-7rem)] overflow-y-auto pb-2 lg:block">
                  <ProfileCard profile={profile} groups={groups} />
                </aside>
              )}
              <div className="min-w-0">
                {profile?.banned && (
                  <div
                    role="alert"
                    className="mb-6 rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger"
                  >
                    {t.moderation.banned}
                  </div>
                )}
                {children}
              </div>
              {profile && (
                <aside className="sticky top-24 hidden max-h-[calc(100dvh-7rem)] overflow-y-auto pb-16 xl:block">
                  <DiscoverColumn profile={profile} groups={groups} />
                </aside>
              )}
            </main>

            {/* Mobil alt menü */}
            <nav
              className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
              aria-label="Mobile"
            >
              <ul className="grid grid-cols-5">
                {nav.map(({ href, label, icon: Icon }) => (
                  <li key={href}>
                    <Link
                      href={href}
                      aria-current={isActive(href) ? "page" : undefined}
                      className={cn(
                        "flex flex-col items-center gap-0.5 py-2 text-[10px] font-medium",
                        isActive(href) ? "text-brand" : "text-muted",
                      )}
                    >
                      <Icon className="size-5" aria-hidden />
                      <span className="max-w-full truncate px-0.5">
                        {label}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        </MessagingDockProvider>
      </BlockProvider>
    </FollowProvider>
  );
}
