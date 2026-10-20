"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { doc, onSnapshot } from "firebase/firestore";
import { ArrowLeft } from "lucide-react";
import { useAuth } from "@/contexts/auth-provider";
import { useI18n } from "@/i18n/provider";
import { firestore } from "@/lib/firebase/client";
import type { Post } from "@/lib/types";
import { PostCard } from "@/components/feed/post-card";
import { Alert } from "@/components/ui/alert";

/** Tek gönderi sayfası (bildirimlerden gelinir); yorumlar açık gelir. */
export default function PostPage() {
  const { id } = useParams<{ id: string }>();
  const { profile } = useAuth();
  const { t } = useI18n();
  const [post, setPost] = useState<Post | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  useEffect(
    () =>
      onSnapshot(
        doc(firestore(), "posts", id),
        (s) => setPost(s.exists() ? ({ id: s.id, ...s.data() } as Post) : null),
        () => setPost(null),
      ),
    [id],
  );

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <Link
        href="/feed"
        className="flex items-center gap-1.5 text-sm font-medium text-muted hover:text-brand"
      >
        <ArrowLeft className="size-4" aria-hidden />
        {t.post.back}
      </Link>
      {error && <Alert>{error}</Alert>}
      {!profile || post === undefined ? (
        <p className="text-sm text-muted">{t.common.loading}</p>
      ) : post === null ? (
        <Alert>{t.post.notFound}</Alert>
      ) : (
        <PostCard
          post={post}
          profile={profile}
          onError={setError}
          defaultOpen
        />
      )}
    </div>
  );
}
