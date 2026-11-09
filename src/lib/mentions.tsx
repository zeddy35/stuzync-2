"use client";

import Link from "next/link";
import { Fragment, useEffect, useMemo, useState, type RefObject } from "react";
import { normalizeName, searchUsers } from "@/lib/search-keys";
import type { UserProfile } from "@/lib/types";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/cn";

export interface Mention {
  uid: string;
  name: string;
}

export const MAX_MENTIONS = 10;

const norm = (s: string) =>
  s
    .toLocaleLowerCase("tr")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/ı/g, "i");

/* ---------------- Etiketlenecek kişiler: sunucuda ad önekiyle ---------------- */

const cache = new Map<string, Promise<UserProfile[]>>();
function findUsers(university: string, q: string) {
  const key = `${university}|${q}`;
  if (!cache.has(key)) {
    if (cache.size > 100) cache.clear();
    cache.set(
      key,
      searchUsers(university, q, 10)
        .then((u) => u.filter((x) => !x.banned))
        .catch(() => []),
    );
  }
  return cache.get(key)!;
}

/**
 * Metin kutusunda "@" ile kişi etiketleme.
 * İmlecin solundaki "@kelime" parçasına göre öneri gösterir; seçilince "@Ad Soyad " yazar.
 */
export function useMentions(
  me: UserProfile,
  text: string,
  setText: (t: string) => void,
  area: RefObject<HTMLTextAreaElement | HTMLInputElement | null>,
  options: { placement?: "down" | "up"; emptyText?: string } = {},
) {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [picked, setPicked] = useState<Mention[]>([]);
  const [caret, setCaret] = useState(0);
  const [active, setActive] = useState(0);

  // İmlecin solundaki @parça
  const token = useMemo(() => {
    const left = text.slice(0, caret);
    const m = /(^|\s)@([\p{L}\p{N}._-]{0,30})$/u.exec(left);
    return m ? { query: m[2], start: left.length - m[2].length - 1 } : null;
  }, [text, caret]);

  // "@" sonrası en az bir harf yazılınca sunucuda ara (kısa gecikmeyle)
  const tokenQuery = token ? normalizeName(token.query) : null;
  useEffect(() => {
    if (!tokenQuery) {
      setUsers([]);
      return;
    }
    let alive = true;
    const timer = setTimeout(() => {
      void findUsers(me.university, tokenQuery).then(
        (u) => alive && setUsers(u),
      );
    }, 150);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [me.university, tokenQuery]);

  const suggestions = useMemo(() => {
    if (!token) return [];
    const q = norm(token.query);
    return users
      .filter(
        (u) =>
          u.uid !== me.uid &&
          (!q ||
            norm(u.displayName)
              .split(/\s+/)
              .some((p) => p.startsWith(q)) ||
            norm(u.displayName).startsWith(q)),
      )
      .slice(0, 5);
  }, [token, users, me.uid]);

  useEffect(() => setActive(0), [token?.query]);

  function choose(u: UserProfile) {
    if (!token) return;
    const before = text.slice(0, token.start);
    const after = text.slice(caret);
    const insert = `@${u.displayName} `;
    const next = before + insert + after;
    setText(next);
    setPicked((p) =>
      p.some((x) => x.uid === u.uid)
        ? p
        : [...p, { uid: u.uid, name: u.displayName }],
    );
    const pos = before.length + insert.length;
    requestAnimationFrame(() => {
      area.current?.focus();
      area.current?.setSelectionRange(pos, pos);
      setCaret(pos);
    });
  }

  /** Gönderirken: metinde hâlâ geçen etiketler */
  function finalMentions(finalText: string) {
    return picked
      .filter((m) => finalText.includes(`@${m.name}`))
      .slice(0, MAX_MENTIONS);
  }

  const bind = {
    // Yazarken imleç konumu hemen güncellensin (tuş bırakmayı beklemeden)
    onInput: (e: React.FormEvent<HTMLTextAreaElement | HTMLInputElement>) =>
      setCaret(e.currentTarget.selectionStart ?? 0),
    onSelect: (
      e: React.SyntheticEvent<HTMLTextAreaElement | HTMLInputElement>,
    ) => setCaret(e.currentTarget.selectionStart ?? 0),
    onKeyUp: (e: React.KeyboardEvent<HTMLTextAreaElement | HTMLInputElement>) =>
      setCaret(e.currentTarget.selectionStart ?? 0),
    onClick: (e: React.MouseEvent<HTMLTextAreaElement | HTMLInputElement>) =>
      setCaret(e.currentTarget.selectionStart ?? 0),
  };

  /** Öneri listesi açıkken ok tuşları + Enter/Tab ile seçim. true dönerse olay tüketildi. */
  function handleKey(
    e: React.KeyboardEvent<HTMLTextAreaElement | HTMLInputElement>,
  ) {
    if (!suggestions.length) return false;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setActive(
        (a) =>
          (a + (e.key === "ArrowDown" ? 1 : -1) + suggestions.length) %
          suggestions.length,
      );
      return true;
    }
    if (e.key === "Enter" || e.key === "Tab") {
      e.preventDefault();
      choose(suggestions[active]);
      return true;
    }
    if (e.key === "Escape") {
      setCaret(-1);
      return true;
    }
    return false;
  }

  function reset() {
    setPicked([]);
  }

  /** Dışarıdan etiket ekler (ör. yoruma yanıt verirken). */
  function add(m: Mention) {
    setPicked((p) => (p.some((x) => x.uid === m.uid) ? p : [...p, m]));
  }

  const menu =
    suggestions.length > 0 ? (
      <ul
        role="listbox"
        className={cn(
          "absolute left-0 right-0 z-30 overflow-hidden rounded-xl border border-line bg-surface shadow-lg",
          options.placement === "up" ? "bottom-full mb-1" : "top-full mt-1",
        )}
      >
        {suggestions.map((u, i) => (
          <li key={u.uid} role="option" aria-selected={i === active}>
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                choose(u);
              }}
              className={cn(
                "flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm",
                i === active ? "bg-brand-soft" : "hover:bg-line/40",
              )}
            >
              <Avatar
                name={u.displayName}
                src={u.photoURL ?? null}
                className="size-7 text-[10px]"
              />
              <span className="min-w-0">
                <span className="block truncate font-medium">
                  {u.displayName}
                </span>
                {u.headline && (
                  <span className="block truncate text-xs text-muted">
                    {u.headline}
                  </span>
                )}
              </span>
            </button>
          </li>
        ))}
      </ul>
    ) : token && options.emptyText ? (
      <p
        className={cn(
          "absolute left-0 right-0 z-30 rounded-xl border border-line bg-surface px-3 py-2 text-xs text-muted shadow-lg",
          options.placement === "up" ? "bottom-full mb-1" : "top-full mt-1",
        )}
      >
        {options.emptyText}
      </p>
    ) : null;

  return { bind, handleKey, menu, finalMentions, reset, add };
}

/** Metindeki "@Ad Soyad" etiketlerini profile bağlantısına çevirir. */
export function MentionText({
  text,
  mentions,
}: {
  text: string;
  mentions?: Mention[];
}) {
  const parts = useMemo(() => {
    const list = (mentions ?? [])
      .filter((m) => m.name)
      .sort((a, b) => b.name.length - a.name.length);
    if (!list.length) return [text];
    const escaped = list.map((m) =>
      `@${m.name}`.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
    );
    const re = new RegExp(`(${escaped.join("|")})`, "g");
    return text.split(re).map((part) => {
      const m = list.find((x) => `@${x.name}` === part);
      return m ? { m } : part;
    });
  }, [text, mentions]);

  return (
    <>
      {parts.map((p, i) =>
        typeof p === "string" ? (
          <Fragment key={i}>{p}</Fragment>
        ) : (
          <Link
            key={i}
            href={`/profile/${p.m.uid}`}
            className="font-semibold text-brand hover:underline"
          >
            @{p.m.name}
          </Link>
        ),
      )}
    </>
  );
}
