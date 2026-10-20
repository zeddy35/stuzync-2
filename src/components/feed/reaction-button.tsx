"use client";

import { useEffect, useRef, useState } from "react";
import { Heart } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { reactionSummary, setReaction } from "@/lib/posts";
import {
  REACTION_EMOJI,
  REACTIONS,
  type Post,
  type ReactionType,
  type UserProfile,
} from "@/lib/types";
import { cn } from "@/lib/cn";

const HOLD_MS = 420;

/**
 * Facebook/LinkedIn tarzı tepki: tıkla = ❤️ (ya da kaldır),
 * basılı tut (mobil) veya üzerinde bekle (masaüstü) = emoji seçici.
 */
export function ReactionButton({
  post,
  profile,
  run,
}: {
  post: Post;
  profile: UserProfile;
  run: (fn: () => Promise<void>) => Promise<void>;
}) {
  const { t } = useI18n();
  const f = t.feed;
  const mine: ReactionType | null = post.likedBy.includes(profile.uid)
    ? (post.reactions?.[profile.uid] ?? "love")
    : null;
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const opened = useRef(false);
  const wrap = useRef<HTMLDivElement>(null);

  // Dışarı dokununca seçici kapanır
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  const clear = () => {
    if (holdTimer.current) clearTimeout(holdTimer.current);
    holdTimer.current = null;
  };

  async function choose(type: ReactionType | null) {
    setOpen(false);
    if (busy) return;
    setBusy(true);
    await run(() => setReaction(profile, post, type));
    setBusy(false);
  }

  const top = reactionSummary(post).slice(0, 3);
  const count = post.likedBy.length;

  return (
    <div
      ref={wrap}
      className="relative"
      onPointerEnter={(e) => {
        if (e.pointerType !== "mouse") return;
        hoverTimer.current = setTimeout(() => setOpen(true), 550);
      }}
      onPointerLeave={(e) => {
        if (e.pointerType !== "mouse") return;
        if (hoverTimer.current) clearTimeout(hoverTimer.current);
        hoverTimer.current = setTimeout(() => setOpen(false), 300);
      }}
    >
      {open && (
        <div
          role="menu"
          aria-label={f.reactTitle}
          onPointerEnter={() =>
            hoverTimer.current && clearTimeout(hoverTimer.current)
          }
          className="stz-pop absolute bottom-full left-0 z-30 mb-2 flex gap-0.5 rounded-full border border-line bg-surface px-1.5 py-1 shadow-xl"
        >
          {REACTIONS.map((r) => (
            <button
              key={r}
              type="button"
              role="menuitem"
              title={f.reactions[r]}
              aria-label={f.reactions[r]}
              onClick={() => choose(mine === r ? null : r)}
              className={cn(
                "grid size-10 place-items-center rounded-full text-2xl transition-transform duration-150 hover:-translate-y-1 hover:scale-125",
                mine === r && "bg-brand-soft",
              )}
            >
              <span aria-hidden>{REACTION_EMOJI[r]}</span>
            </button>
          ))}
        </div>
      )}
      <button
        type="button"
        disabled={busy}
        aria-pressed={!!mine}
        aria-haspopup="menu"
        onContextMenu={(e) => e.preventDefault()}
        onPointerDown={() => {
          opened.current = false;
          clear();
          holdTimer.current = setTimeout(() => {
            opened.current = true;
            setOpen(true);
            if ("vibrate" in navigator) navigator.vibrate?.(10);
          }, HOLD_MS);
        }}
        onPointerUp={clear}
        onPointerLeave={clear}
        onPointerCancel={clear}
        onClick={() => {
          if (opened.current) {
            opened.current = false;
            return;
          }
          void choose(mine ? null : "love");
        }}
        className={cn(
          "flex touch-manipulation select-none items-center gap-1.5 rounded-lg px-3 py-1.5 transition-colors hover:bg-line/40 [-webkit-touch-callout:none]",
          mine
            ? mine === "love"
              ? "text-danger"
              : "text-brand"
            : "text-muted",
        )}
      >
        {mine && mine !== "love" ? (
          <span className="text-base leading-none" aria-hidden>
            {REACTION_EMOJI[mine]}
          </span>
        ) : (
          <Heart className={cn("size-4", mine && "fill-current")} aria-hidden />
        )}
        {mine ? f.reactions[mine] : f.like}
        {count > 0 && (
          <span className="flex items-center gap-1 text-muted">
            <span className="flex -space-x-1 text-sm leading-none" aria-hidden>
              {top.map((r) => (
                <span key={r}>{REACTION_EMOJI[r]}</span>
              ))}
            </span>
            {count}
          </span>
        )}
      </button>
    </div>
  );
}
