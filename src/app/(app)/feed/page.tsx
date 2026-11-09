"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Sparkles, Users } from "lucide-react";
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
  type DocumentData,
  type Query,
} from "firebase/firestore";
import { firestore } from "@/lib/firebase/client";
import { OFFICIAL_ID, useFollow } from "@/lib/follows";
import { useBlocks } from "@/lib/blocks";
import { cn } from "@/lib/cn";
import { useAuth } from "@/contexts/auth-provider";
import { useI18n } from "@/i18n/provider";
import { authErrorMessage } from "@/lib/auth-errors";
import { FEED_PAGE, feedQuery, pinnedQuery, toPost } from "@/lib/posts";

/** En fazla bu kadar sayfa (FEED_PAGE x MAX_PAGES gönderi) yüklenir. */
const MAX_PAGES = 25;
import { Composer, type ComposerHandle } from "@/components/feed/composer";
import { OnboardingCard } from "@/components/feed/onboarding-card";
import type { Post } from "@/lib/types";
import { PostCard } from "@/components/feed/post-card";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { useMyGroups } from "@/hooks/use-my-groups";

export default function FeedPage() {
  const { profile } = useAuth();
  const { t } = useI18n();
  const f = t.feed;
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { groups } = useMyGroups(profile);
  const [pinned, setPinned] = useState<Post[]>([]);
  const composer = useRef<ComposerHandle>(null);

  useEffect(() => {
    if (!profile) return;
    return onSnapshot(
      pinnedQuery(profile),
      (s) => setPinned(s.docs.map(toPost)),
      () => setPinned([]),
    );
  }, [profile]);

  // "Takip ettiklerin": takip edilen kişilerin (ilk 30) ve StuZync'in resmi gönderileri
  const [tab, setTab] = useState<"all" | "following">("all");
  const { following } = useFollow();
  const { isHidden } = useBlocks();
  const [followPosts, setFollowPosts] = useState<Post[] | null>(null);
  const followKey = [...following].sort().join(",");
  useEffect(() => {
    if (!profile || tab !== "following") return;
    const db = firestore();
    const base = [
      where("university", "==", profile.university),
      where("hidden", "==", false),
    ];
    const authors = [...following]
      .filter((x) => x !== OFFICIAL_ID)
      .slice(0, 30);
    const parts: Record<string, Post[]> = {};
    let pending = 0;
    const merge = () =>
      setFollowPosts(
        Object.values(parts)
          .flat()
          .filter((p, i, a) => a.findIndex((x) => x.id === p.id) === i)
          .sort(
            (a, b) =>
              (b.createdAt?.toMillis() ?? Date.now()) -
              (a.createdAt?.toMillis() ?? Date.now()),
          ),
      );
    const unsubs: (() => void)[] = [];
    const listen = (key: string, q: Query<DocumentData>) => {
      pending++;
      unsubs.push(
        onSnapshot(
          q,
          (snap) => {
            parts[key] = snap.docs.map(toPost);
            merge();
          },
          () => {
            parts[key] = [];
            merge();
          },
        ),
      );
    };
    if (authors.length)
      listen(
        "people",
        query(
          collection(db, "posts"),
          ...base,
          where("authorId", "in", authors),
          orderBy("createdAt", "desc"),
          limit(50),
        ),
      );
    if (following.has(OFFICIAL_ID))
      listen(
        "official",
        query(
          collection(db, "posts"),
          ...base,
          where("asOfficial", "==", true),
          orderBy("createdAt", "desc"),
          limit(20),
        ),
      );
    if (!pending) setFollowPosts([]);
    return () => unsubs.forEach((u) => u());
  }, [profile, tab, followKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Sonsuz kaydırma: aşağı inildikçe canlı dinleyicinin sınırı bir sayfa büyür.
  // Liste tamamen gerçek zamanlı kalır; yeni gönderi gelince kayma ya da boşluk oluşmaz.
  const [pages, setPages] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const sentinel = useRef<HTMLDivElement>(null);

  // Sabitlenmiş gönderiler en üstte; akışta ikinci kez görünmez.
  // Engellenen / engelleyen kişilerin gönderileri gösterilmez.
  const ordered = useMemo(() => {
    const visible = (list: Post[]) => list.filter((p) => !isHidden(p.authorId));
    if (tab === "following") return followPosts && visible(followPosts);
    if (posts === null) return null;
    const ids = new Set(pinned.map((p) => p.id));
    return visible([...pinned, ...posts.filter((p) => !ids.has(p.id))]);
  }, [posts, pinned, tab, followPosts, isHidden]);

  useEffect(() => {
    if (!profile) return;
    const max = FEED_PAGE * pages;
    return onSnapshot(
      feedQuery(profile, max),
      (s) => {
        setPosts(s.docs.map(toPost));
        setHasMore(s.docs.length >= max);
        setLoadingMore(false);
      },
      (err) => {
        setError(authErrorMessage(err, t));
        setLoadingMore(false);
      },
    );
  }, [profile, t, pages]);

  const loadMore = useCallback(() => {
    if (loadingMore || !hasMore || pages >= MAX_PAGES) return;
    setLoadingMore(true);
    setPages((n) => n + 1);
  }, [loadingMore, hasMore, pages]);

  // Listenin sonu görünür olunca bir sonraki sayfayı getir
  useEffect(() => {
    const el = sentinel.current;
    if (!el || tab !== "all" || !hasMore) return;
    const io = new IntersectionObserver(
      (entries) => entries.some((e) => e.isIntersecting) && loadMore(),
      { rootMargin: "600px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [loadMore, tab, hasMore, posts]);

  if (!profile) return <p className="text-sm text-muted">{t.common.loading}</p>;

  return (
    // Kenar sütunlar (profil, keşif) artık tüm sayfalarda layout'ta.
    <div className="mx-auto w-full min-w-0 max-w-2xl">
      <h1 className="sr-only">{f.title}</h1>

      <OnboardingCard
        profile={profile}
        groups={groups}
        onWrite={() => composer.current?.focus()}
      />

      <Composer ref={composer} profile={profile} />

      <div role="tablist" className="mt-4 flex gap-1 border-b border-line">
        {(["all", "following"] as const).map((k) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={tab === k}
            onClick={() => setTab(k)}
            className={cn(
              "-mb-px border-b-2 px-3 py-2 text-sm font-semibold transition-colors",
              tab === k
                ? "border-brand text-brand"
                : "border-transparent text-muted hover:text-foreground",
            )}
          >
            {k === "all" ? t.follow.tabAll : t.follow.tabFollowing}
          </button>
        ))}
      </div>

      <div className="mt-4 flex flex-col gap-3">
        {error && <Alert>{error}</Alert>}
        {ordered === null ? (
          <p className="text-sm text-muted">{t.common.loading}</p>
        ) : ordered.length === 0 && tab === "following" ? (
          <p className="rounded-2xl border border-dashed border-line bg-surface px-6 py-8 text-center text-sm text-muted">
            {t.follow.emptyFollowing}
          </p>
        ) : ordered.length === 0 ? (
          <div className="flex flex-col items-center rounded-2xl border border-dashed border-line bg-surface px-6 py-10 text-center">
            <span className="grid size-12 place-items-center rounded-2xl bg-brand-soft">
              <Sparkles className="size-6 text-brand" aria-hidden />
            </span>
            <h2 className="mt-3 font-semibold">{f.emptyTitle}</h2>
            <p className="mt-1 max-w-sm text-sm text-muted">{f.emptyText}</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <Button
                className="h-9 px-4"
                onClick={() => composer.current?.focus()}
              >
                {f.share}
              </Button>
              <Link
                href="/groups"
                className="flex h-9 items-center gap-1.5 rounded-lg border border-line px-4 text-sm font-medium hover:bg-line/40"
              >
                <Users className="size-4" aria-hidden />
                {f.emptyGroups}
              </Link>
            </div>
          </div>
        ) : (
          ordered.map((p) => (
            <PostCard
              key={p.id}
              post={p}
              profile={profile}
              onError={setError}
            />
          ))
        )}
        {tab === "all" && ordered && ordered.length > 0 && (
          <div ref={sentinel} className="py-4 text-center text-xs text-muted">
            {hasMore && pages < MAX_PAGES
              ? loadingMore
                ? t.common.loading
                : ""
              : f.end}
          </div>
        )}
      </div>
    </div>
  );
}
