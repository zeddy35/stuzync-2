"use client";

import { useState } from "react";
import { Check, Plus, UserCheck, Users } from "lucide-react";
import { useAuth } from "@/contexts/auth-provider";
import { useI18n } from "@/i18n/provider";
import { useFollow } from "@/lib/follows";
import { cn } from "@/lib/cn";

/**
 * Takip et / Takip ediliyor / Bağlantı.
 * variant="pill": profil sayfası; variant="link": gönderi başlığındaki küçük metin buton.
 */
export function FollowButton({
  target,
  variant = "pill",
  className,
}: {
  target: string;
  variant?: "pill" | "link";
  className?: string;
}) {
  const { profile } = useAuth();
  const { t } = useI18n();
  const fl = t.follow;
  const { following, followers, ready, follow, unfollow } = useFollow();
  const [busy, setBusy] = useState(false);
  const [hover, setHover] = useState(false);

  if (!profile || target === profile.uid || !ready) return null;
  const isFollowing = following.has(target);
  const mutual = isFollowing && followers.has(target);

  async function toggle() {
    setBusy(true);
    try {
      if (isFollowing) await unfollow(target);
      else await follow(target);
    } catch {
      // Ağ / izin hatası: durum geri alındı
    } finally {
      setBusy(false);
    }
  }

  if (variant === "link") {
    // Gönderide sadece henüz takip etmiyorsan görünür (LinkedIn gibi)
    if (isFollowing) return null;
    return (
      <>
        <span className="text-xs text-muted" aria-hidden>
          ·
        </span>
        <button
          type="button"
          disabled={busy || profile.banned}
          onClick={toggle}
          className={cn(
            "inline-flex shrink-0 items-center gap-0.5 text-xs font-semibold text-brand hover:underline disabled:opacity-50",
            className,
          )}
        >
          <Plus className="size-3.5" aria-hidden />
          {fl.follow}
        </button>
      </>
    );
  }

  const label = isFollowing
    ? hover
      ? fl.unfollow
      : mutual
        ? fl.connected
        : fl.following
    : fl.follow;
  const Icon = isFollowing
    ? mutual
      ? Users
      : hover
        ? Check
        : UserCheck
    : Plus;

  return (
    <button
      type="button"
      disabled={busy || profile.banned}
      onClick={toggle}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      title={mutual ? fl.connectedHint : undefined}
      className={cn(
        "flex items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-semibold transition-colors disabled:opacity-50",
        isFollowing
          ? hover
            ? "border border-danger/40 text-danger"
            : "border border-line text-foreground"
          : "bg-brand text-brand-foreground hover:bg-brand-dark",
        className,
      )}
    >
      <Icon className="size-4" aria-hidden />
      {label}
    </button>
  );
}
