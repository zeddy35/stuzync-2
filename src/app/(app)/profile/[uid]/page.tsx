"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { doc, onSnapshot } from "firebase/firestore";
import { MessagesSquare, Pencil } from "lucide-react";
import { useAuth } from "@/contexts/auth-provider";
import { useI18n } from "@/i18n/provider";
import { firestore } from "@/lib/firebase/client";
import { openConversation } from "@/lib/dm";
import { useMessagingDock } from "@/components/messaging/messaging-dock";
import { FollowButton } from "@/components/follow-button";
import { useFollow, useFollowCounts } from "@/lib/follows";
import { authErrorMessage } from "@/lib/auth-errors";
import { universityName } from "@/lib/edu";
import { userPostsQuery } from "@/lib/experiences";
import { toPost } from "@/lib/posts";
import type { Post, UserProfile } from "@/lib/types";
import { Avatar } from "@/components/ui/avatar";
import { OfficialBadge } from "@/components/ui/official-badge";
import { ReportButton } from "@/components/moderation/report-button";
import { NameFixButton } from "@/components/moderation/name-fix-button";
import { BlockButton } from "@/components/block-button";
import { useBlocks } from "@/lib/blocks";
import { ExperienceSection } from "@/components/profile/experience-section";
import { PostCard } from "@/components/feed/post-card";
import { Alert } from "@/components/ui/alert";

export default function ProfilePage() {
  const { isHidden } = useBlocks();
  const { uid } = useParams<{ uid: string }>();
  const { profile: me } = useAuth();
  const { t } = useI18n();
  const p = t.profilePage;
  const [user, setUser] = useState<UserProfile | null | undefined>(undefined);
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [opening, setOpening] = useState(false);
  const router = useRouter();
  const { openChat } = useMessagingDock();
  const { followers } = useFollow();
  const counts = useFollowCounts(uid, me?.university);

  useEffect(
    () =>
      onSnapshot(
        doc(firestore(), "users", uid),
        (s) => setUser(s.exists() ? (s.data() as UserProfile) : null),
        () => setUser(null),
      ),
    [uid],
  );

  useEffect(() => {
    if (!me || !user) return;
    return onSnapshot(
      userPostsQuery(me, uid),
      (s) => setPosts(s.docs.map(toPost).filter((p) => !p.asOfficial)),
      () => setPosts([]),
    );
  }, [me, user, uid]);

  if (!me || user === undefined)
    return <p className="text-sm text-muted">{t.common.loading}</p>;
  if (user === null)
    return (
      <div className="mx-auto max-w-2xl">
        <Alert>{p.notFound}</Alert>
      </div>
    );

  const own = me.uid === uid;
  const sub = [
    user.department,
    user.classYear ? t.settings.classYearOption(user.classYear) : null,
    universityName(user.university),
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <section className="rounded-2xl border border-line bg-surface">
        <div className="relative h-24 overflow-hidden rounded-t-2xl bg-gradient-to-br from-brand to-brand-dark sm:h-28">
          <span className="absolute inset-x-0 bottom-0 h-1 bg-accent" />
        </div>
        <div className="relative z-10 px-5 pb-5">
          <div className="-mt-12 flex items-end justify-between gap-3">
            <span className="rounded-full ring-4 ring-surface">
              <Avatar
                name={user.displayName}
                src={user.photoURL ?? null}
                className="size-24 text-3xl"
              />
            </span>
            {own ? (
              <Link
                href="/settings"
                className="mb-1 flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-sm font-medium hover:bg-line/40"
              >
                <Pencil className="size-3.5" aria-hidden />
                {p.edit}
              </Link>
            ) : (
              <div className="mb-1 flex items-center gap-1.5">
                <FollowButton target={uid} />
                <button
                  type="button"
                  disabled={opening || me.banned || isHidden(uid)}
                  onClick={async () => {
                    setOpening(true);
                    try {
                      const convId = await openConversation(me, uid);
                      if (openChat(convId)) setOpening(false);
                      else router.push(`/messages/${convId}`);
                    } catch (err) {
                      setError(authErrorMessage(err, t));
                      setOpening(false);
                    }
                  }}
                  className="flex items-center gap-1.5 rounded-full border border-brand px-4 py-1.5 text-sm font-semibold text-brand hover:bg-brand-soft disabled:opacity-50"
                >
                  <MessagesSquare className="size-4" aria-hidden />
                  {t.dm.message}
                </button>
                <ReportButton
                  target={{ type: "user", path: `users/${uid}`, authorId: uid }}
                />
                <BlockButton uid={uid} name={user.displayName} />
                <NameFixButton user={user} />
              </div>
            )}
          </div>
          <h1 className="mt-3 flex flex-wrap items-center gap-2 text-2xl font-bold">
            {user.displayName}
            <OfficialBadge official={!!user.official} />
          </h1>
          {user.headline && <p className="mt-1 text-[15px]">{user.headline}</p>}
          <p className="mt-1 text-sm text-muted">{sub}</p>
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            {counts && (
              <>
                <span className="font-semibold text-brand">
                  {t.follow.followers(counts.followers)}
                </span>
                <span className="text-muted">
                  {t.follow.followingCount(counts.following)}
                </span>
              </>
            )}
            {!own && followers.has(uid) && (
              <span className="rounded-full bg-line/60 px-2 py-0.5 text-xs text-muted">
                {t.follow.followsYou}
              </span>
            )}
          </p>
        </div>
      </section>

      <ExperienceSection uid={uid} editable={own} />

      <section>
        <h2 className="mb-3 px-1 font-semibold">{p.posts}</h2>
        {error && <Alert>{error}</Alert>}
        <div className="flex flex-col gap-3">
          {posts === null ? (
            <p className="text-sm text-muted">{t.common.loading}</p>
          ) : posts.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-line p-6 text-center text-sm text-muted">
              {p.noPosts}
            </p>
          ) : (
            posts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                profile={me}
                onError={setError}
              />
            ))
          )}
        </div>
      </section>
    </div>
  );
}
