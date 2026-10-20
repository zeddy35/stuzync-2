"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Sparkles, Users } from "lucide-react";
import { onSnapshot } from "firebase/firestore";
import { useAuth } from "@/contexts/auth-provider";
import { useI18n } from "@/i18n/provider";
import { authErrorMessage } from "@/lib/auth-errors";
import { feedQuery, pinnedQuery, toPost } from "@/lib/posts";
import { Composer, type ComposerHandle } from "@/components/feed/composer";
import { OnboardingCard } from "@/components/feed/onboarding-card";
import type { Post } from "@/lib/types";
import { PostCard } from "@/components/feed/post-card";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { useMyGroups } from "@/hooks/use-my-groups";
import { DiscoverColumn, ProfileCard } from "@/components/feed/home-sidebars";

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

  // Sabitlenmiş gönderiler en üstte; akışta ikinci kez görünmez.
  const ordered = useMemo(() => {
    if (posts === null) return null;
    const ids = new Set(pinned.map((p) => p.id));
    return [...pinned, ...posts.filter((p) => !ids.has(p.id))];
  }, [posts, pinned]);

  useEffect(() => {
    if (!profile) return;
    return onSnapshot(
      feedQuery(profile),
      (s) => setPosts(s.docs.map(toPost)),
      (err) => setError(authErrorMessage(err, t)),
    );
  }, [profile, t]);

  if (!profile) return <p className="text-sm text-muted">{t.common.loading}</p>;

  return (
    // LinkedIn tarzı ana sayfa: solda profil, ortada akış, sağda keşif.
    // Mobilde sadece akış görünür (diğer bölümler alt menüden).
    <div className="grid items-start gap-5 lg:grid-cols-[225px_minmax(0,1fr)_300px]">
      <aside className="hidden lg:sticky lg:top-24 lg:block">
        <ProfileCard profile={profile} groups={groups} />
      </aside>

      <div className="mx-auto w-full min-w-0 max-w-2xl">
        <h1 className="sr-only">{f.title}</h1>

        <OnboardingCard
          profile={profile}
          groups={groups}
          onWrite={() => composer.current?.focus()}
        />

        <Composer ref={composer} profile={profile} />

        <div className="mt-4 flex flex-col gap-3">
          {error && <Alert>{error}</Alert>}
          {ordered === null ? (
            <p className="text-sm text-muted">{t.common.loading}</p>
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
        </div>
      </div>

      <aside className="hidden lg:sticky lg:top-24 lg:block">
        <DiscoverColumn profile={profile} groups={groups} />
      </aside>
    </div>
  );
}
