"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { collection, getDocs, limit, query, where } from "firebase/firestore";
import { Search } from "lucide-react";
import { useAuth } from "@/contexts/auth-provider";
import { useI18n } from "@/i18n/provider";
import { firestore } from "@/lib/firebase/client";
import { toGroup } from "@/lib/groups";
import { feedQuery, toPost } from "@/lib/posts";
import { searchUsers } from "@/lib/search-keys";
import type { Group, Post, UserProfile } from "@/lib/types";
import { Avatar } from "@/components/ui/avatar";
import { GroupAvatar } from "@/components/groups/group-avatar";
import { relativeTime } from "@/lib/relative-time";

/** Türkçe duyarlı, aksan/büyük-küçük harf bağımsız karşılaştırma. */
const norm = (s: string | undefined) =>
  (s ?? "")
    .toLocaleLowerCase("tr")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/ı/g, "i");

/**
 * Kişiler: sunucuda ad önekleriyle (searchKeys) aranır.
 * Gruplar ve son gönderiler pilot ölçeğinde bir kez yüklenip tarayıcıda süzülür.
 * Ölçeklenince Algolia / Typesense gibi bir arama servisine taşınmalı.
 */
export default function SearchPage() {
  const { profile } = useAuth();
  const { t, locale } = useI18n();
  const s = t.search;
  const [q, setQ] = useState("");
  const [data, setData] = useState<{
    groups: Group[];
    posts: Post[];
  } | null>(null);
  // Kişiler sunucuda ad öneklerinden aranır (tüm kampüsü indirmeden).
  const [people, setPeople] = useState<{ term: string; users: UserProfile[] }>({
    term: "",
    users: [],
  });

  useEffect(() => {
    if (!profile) return;
    const db = firestore();
    const uni = where("university", "==", profile.university);
    void Promise.all([
      getDocs(query(collection(db, "groups"), uni, limit(500))),
      getDocs(feedQuery(profile, 200)),
    ])
      .then(([g, p]) =>
        setData({
          groups: g.docs.map(toGroup),
          posts: p.docs.map(toPost),
        }),
      )
      .catch(() => setData({ groups: [], posts: [] }));
  }, [profile]);

  const term = norm(q.trim());

  useEffect(() => {
    if (!profile || term.length < 2) return;
    let alive = true;
    const timer = setTimeout(() => {
      searchUsers(profile.university, term, 40)
        .then((users) => alive && setPeople({ term, users }))
        .catch(() => alive && setPeople({ term, users: [] }));
    }, 250);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [profile, term]);
  const results = useMemo(() => {
    if (!data || term.length < 2) return null;
    const has = (...fields: (string | undefined)[]) =>
      fields.some((f) => norm(f).includes(term));
    return {
      // Sunucu en uzun kelimeye göre getirir; diğer kelimeler burada süzülür.
      users: people.users
        .filter((u) =>
          term
            .split(/\s+/)
            .filter(Boolean)
            .every((w) => norm(u.displayName).includes(w)),
        )
        .slice(0, 20),
      groups: data.groups
        .filter((g) => has(g.name, g.description))
        .slice(0, 20),
      posts: data.posts.filter((p) => has(p.text, p.authorName)).slice(0, 20),
    };
  }, [data, term, people]);

  const empty =
    results &&
    !results.users.length &&
    !results.groups.length &&
    !results.posts.length;

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="sr-only">{s.title}</h1>
      <label className="flex items-center gap-2 rounded-2xl border border-line bg-surface px-4 py-3 focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/20">
        <Search className="size-5 text-muted" aria-hidden />
        <span className="sr-only">{s.placeholder}</span>
        <input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={s.placeholder}
          className="flex-1 bg-transparent text-[15px] outline-none placeholder:text-muted"
        />
      </label>

      {data === null ? (
        <p className="mt-6 text-sm text-muted">{t.common.loading}</p>
      ) : !results ? (
        <p className="mt-6 text-center text-sm text-muted">{s.hint}</p>
      ) : empty ? (
        <p className="mt-6 text-center text-sm text-muted">{s.none}</p>
      ) : (
        <div className="mt-6 flex flex-col gap-6">
          {results.users.length > 0 && (
            <Section title={s.people}>
              {results.users.map((u) => (
                <Link
                  key={u.uid}
                  href={`/profile/${u.uid}`}
                  className="flex items-center gap-3 px-4 py-3 hover:bg-line/30"
                >
                  <Avatar
                    name={u.displayName}
                    src={u.photoURL ?? null}
                    className="size-10 text-xs"
                  />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">
                      {u.displayName}
                    </span>
                    <span className="block truncate text-xs text-muted">
                      {u.headline || u.department || ""}
                    </span>
                  </span>
                </Link>
              ))}
            </Section>
          )}
          {results.groups.length > 0 && (
            <Section title={s.groups}>
              {results.groups.map((g) => (
                <Link
                  key={g.id}
                  href={`/groups/${g.id}`}
                  className="flex items-center gap-3 px-4 py-3 hover:bg-line/30"
                >
                  <GroupAvatar
                    src={g.photoURL}
                    kind={g.type}
                    className="size-10"
                  />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">
                      {g.name}
                    </span>
                    <span className="block truncate text-xs text-muted">
                      {t.groups.type[g.type]} ·{" "}
                      {t.groups.members(g.memberCount ?? 0)}
                    </span>
                  </span>
                </Link>
              ))}
            </Section>
          )}
          {results.posts.length > 0 && (
            <Section title={s.posts}>
              {results.posts.map((p) => (
                <Link
                  key={p.id}
                  href={`/post/${p.id}`}
                  className="block px-4 py-3 hover:bg-line/30"
                >
                  <span className="block text-xs text-muted">
                    {p.authorName}
                    {p.createdAt &&
                      ` · ${relativeTime(p.createdAt.toDate(), locale, t.feed.justNow)}`}
                  </span>
                  <span className="mt-0.5 line-clamp-2 text-sm">{p.text}</span>
                </Link>
              ))}
            </Section>
          )}
        </div>
      )}
    </div>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <h2 className="mb-2 px-1 text-sm font-semibold text-muted">{title}</h2>
      <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
        {children}
      </div>
    </section>
  );
}
