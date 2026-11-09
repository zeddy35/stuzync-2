"use client";

import { useConfirm } from "@/components/ui/confirm-dialog";
import { ReportButton } from "@/components/moderation/report-button";
import { checkText } from "@/lib/moderation/word-filter";
import { hideContent } from "@/lib/moderation/reports";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useBlocks } from "@/lib/blocks";
import { onSnapshot } from "firebase/firestore";
import {
  BadgeCheck,
  CornerDownRight,
  Download,
  FileText,
  MessageCircle,
  Pencil,
  Pin,
  PinOff,
  SendHorizontal,
  Trash2,
  EyeOff,
} from "lucide-react";
import { OfficialBadge } from "@/components/ui/official-badge";
import { FollowButton } from "@/components/follow-button";
import { OFFICIAL_ID } from "@/lib/follows";
import { LogoMark } from "@/components/logo";
import { useAuth } from "@/contexts/auth-provider";
import Link from "next/link";
import { MentionText, useMentions } from "@/lib/mentions";
import { useUserMeta } from "@/lib/user-photos";
import { setPinned } from "@/lib/admin";
import { useI18n } from "@/i18n/provider";
import { authErrorMessage } from "@/lib/auth-errors";
import {
  addComment,
  COMMENT_MAX,
  commentsQuery,
  deleteComment,
  deletePost,
  setPostOfficial,
  editPost,
  POST_MAX,
  toComment,
} from "@/lib/posts";
import { relativeTime } from "@/lib/relative-time";
import type { Comment, Post, PostAttachment, UserProfile } from "@/lib/types";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/cn";
import { ReactionButton } from "@/components/feed/reaction-button";

export function PostCard({
  post,
  profile,
  onError,
  defaultOpen = false,
}: {
  post: Post;
  profile: UserProfile;
  onError: (msg: string) => void;
  /** Yorumlar açık başlasın (tek gönderi sayfası) */
  defaultOpen?: boolean;
}) {
  const { t, locale } = useI18n();
  const f = t.feed;
  const confirm = useConfirm();
  const mine = post.authorId === profile.uid;
  const { isAdmin, isModerator } = useAuth();
  // Moderatör başkasının gönderisini/yorumunu doğrudan gizler ya da siler (kurallar izin veriyor).
  const canModerate = isModerator && !mine;
  const authorMeta = useUserMeta(post.authorId);
  const date = post.createdAt?.toDate();
  const [open, setOpen] = useState(defaultOpen);
  const [allComments, setComments] = useState<Comment[] | null>(null);
  const { isHidden } = useBlocks();
  // Engellenen / engelleyen kişilerin yorumları gösterilmez.
  const comments = useMemo(
    () => allComments && allComments.filter((c) => !isHidden(c.authorId)),
    [allComments, isHidden],
  );
  const [text, setText] = useState("");
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const commentRef = useRef<HTMLInputElement>(null);
  const mention = useMentions(profile, text, setText, commentRef, {
    placement: "up",
    emptyText: f.noMentionMatch,
  });
  const [replyTo, setReplyTo] = useState<Comment["replyTo"] | null>(null);

  function startReply(c: Comment) {
    // Tek seviye: yanıta yanıt da ana yorumun altında toplanır
    setReplyTo({
      id: c.replyTo?.id ?? c.id,
      authorId: c.authorId,
      authorName: c.authorName,
    });
    if (c.authorId !== profile.uid) {
      const tag = `@${c.authorName} `;
      setText(tag);
      mention.add({ uid: c.authorId, name: c.authorName });
    }
    requestAnimationFrame(() => commentRef.current?.focus());
  }
  const [busy, setBusy] = useState(false);
  // Çift tıklamada eski "beğenilmemiş" durumuyla ikinci istek gitmesin.

  useEffect(() => {
    if (!open) return;
    return onSnapshot(
      commentsQuery(post.id),
      (s) => setComments(s.docs.map(toComment)),
      (err) => onError(authErrorMessage(err, t)),
    );
  }, [open, post.id, t, onError]);

  async function run(fn: () => Promise<void>) {
    try {
      await fn();
    } catch (err) {
      onError(authErrorMessage(err, t));
    }
  }

  async function onComment(e: FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    if (!checkText(text).ok) return onError(t.moderation.blocked);
    setBusy(true);
    await run(async () => {
      await addComment(
        profile,
        post.id,
        text,
        mention.finalMentions(text),
        replyTo ?? null,
      );
      setText("");
      setReplyTo(null);
      mention.reset();
    });
    setBusy(false);
  }

  return (
    <article
      className={cn(
        "rounded-2xl border bg-surface p-4 sm:p-5",
        post.pinned ? "border-brand/40" : "border-line",
      )}
    >
      {post.pinned && (
        <p className="mb-3 flex items-center gap-1.5 border-b border-line pb-2 text-xs font-semibold text-muted">
          <Pin className="size-3.5 text-brand" aria-hidden />
          {f.pinned}
        </p>
      )}
      <header className="flex items-center gap-3">
        {post.asOfficial ? (
          <LogoMark className="size-10 shrink-0" />
        ) : (
          <Link href={`/profile/${post.authorId}`} className="shrink-0">
            <Avatar name={post.authorName} uid={post.authorId} />
          </Link>
        )}
        <div className="min-w-0 flex-1">
          <p className="flex min-w-0 items-center gap-1.5">
            {post.asOfficial ? (
              <span className="truncate text-sm font-semibold">
                {post.authorName}
              </span>
            ) : (
              <Link
                href={`/profile/${post.authorId}`}
                className="truncate text-sm font-semibold hover:text-brand hover:underline"
              >
                {post.authorName}
              </Link>
            )}
            <OfficialBadge
              {...(post.asOfficial
                ? { official: true }
                : { uid: post.authorId })}
            />
            {(post.asOfficial || !mine) && (
              <FollowButton
                target={post.asOfficial ? OFFICIAL_ID : post.authorId}
                variant="link"
              />
            )}
          </p>
          {post.asOfficial ? (
            <p className="truncate text-xs text-muted">{f.officialAccount}</p>
          ) : (
            authorMeta.headline && (
              <p className="truncate text-xs text-muted">
                {authorMeta.headline}
              </p>
            )
          )}
          <p className="text-xs text-muted">
            {date ? relativeTime(date, locale, f.justNow) : f.justNow}
            {post.editedAt && ` · ${f.edited}`}
          </p>
        </div>
        {isAdmin && mine && (
          <button
            type="button"
            aria-label={post.asOfficial ? f.moveToMe : f.moveToOfficial}
            title={post.asOfficial ? f.moveToMe : f.moveToOfficial}
            onClick={() =>
              run(() => setPostOfficial(profile, post.id, !post.asOfficial))
            }
            className={cn(
              "grid size-8 place-items-center rounded-lg hover:bg-brand-soft hover:text-brand",
              post.asOfficial ? "text-brand" : "text-muted",
            )}
          >
            <BadgeCheck className="size-4" aria-hidden />
          </button>
        )}
        {isAdmin && (
          <button
            type="button"
            aria-label={post.pinned ? f.unpin : f.pin}
            title={post.pinned ? f.unpin : f.pin}
            onClick={() => run(() => setPinned(post.id, !post.pinned))}
            className={cn(
              "grid size-8 place-items-center rounded-lg hover:bg-brand-soft hover:text-brand",
              post.pinned ? "text-brand" : "text-muted",
            )}
          >
            {post.pinned ? (
              <PinOff className="size-4" aria-hidden />
            ) : (
              <Pin className="size-4" aria-hidden />
            )}
          </button>
        )}
        {mine && !editing && (
          <button
            type="button"
            aria-label={f.edit}
            title={f.edit}
            onClick={() => {
              setDraft(post.text);
              setEditing(true);
            }}
            className="grid size-8 place-items-center rounded-lg text-muted hover:bg-line/40 hover:text-foreground"
          >
            <Pencil className="size-4" aria-hidden />
          </button>
        )}
        {canModerate && (
          <button
            type="button"
            aria-label={t.moderation.panel.hide}
            title={t.moderation.panel.hide}
            onClick={async () =>
              (await confirm(t.moderation.panel.hide + "?")) &&
              run(() => hideContent(`posts/${post.id}`))
            }
            className="grid size-8 place-items-center rounded-lg text-muted hover:bg-line/40 hover:text-foreground"
          >
            <EyeOff className="size-4" aria-hidden />
          </button>
        )}
        {(mine || canModerate) && (
          <button
            type="button"
            aria-label={f.delete}
            title={f.delete}
            onClick={async () =>
              (await confirm(f.deleteConfirm)) && run(() => deletePost(post.id))
            }
            className="grid size-8 place-items-center rounded-lg text-muted hover:bg-danger/10 hover:text-danger"
          >
            <Trash2 className="size-4" aria-hidden />
          </button>
        )}
        <ReportButton
          compact
          target={{
            type: "post",
            path: `posts/${post.id}`,
            authorId: post.authorId,
          }}
        />
      </header>

      {editing ? (
        <form
          className="mt-3 flex flex-col gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            const next = draft.trim();
            if (!next || next === post.text) return setEditing(false);
            if (!checkText(next).ok) return onError(t.moderation.blocked);
            setSaving(true);
            try {
              await editPost(post.id, next);
              setEditing(false);
            } catch (err) {
              onError(authErrorMessage(err, t));
            } finally {
              setSaving(false);
            }
          }}
        >
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={POST_MAX}
            rows={4}
            autoFocus
            className="w-full resize-y rounded-xl border border-line bg-background px-3 py-2 text-[15px] leading-relaxed outline-none focus:border-brand focus:bg-surface focus:ring-2 focus:ring-brand/20"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="h-8 rounded-lg border border-line px-3 text-sm font-medium hover:bg-line/40"
            >
              {f.cancel}
            </button>
            <button
              type="submit"
              disabled={saving || !draft.trim()}
              className="h-8 rounded-lg bg-brand px-4 text-sm font-semibold text-brand-foreground hover:bg-brand-dark disabled:opacity-50"
            >
              {saving ? f.saving : f.save}
            </button>
          </div>
        </form>
      ) : (
        post.text && (
          <p className="mt-3 whitespace-pre-wrap break-words text-[15px] leading-relaxed">
            <MentionText text={post.text} mentions={post.mentions} />
          </p>
        )
      )}

      <Attachments items={post.attachments ?? []} />

      <div className="mt-4 flex items-center gap-1 border-t border-line pt-2 text-sm">
        <ReactionButton post={post} profile={profile} run={run} />
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-muted transition-colors hover:bg-line/40"
        >
          <MessageCircle className="size-4" aria-hidden />
          {f.comments(Math.max(0, post.commentCount))}
        </button>
      </div>

      {open && (
        <div className="mt-2 flex flex-col gap-3">
          {comments === null ? (
            <p className="text-xs text-muted">{t.common.loading}</p>
          ) : (
            (() => {
              // Yanıtları ana yorumun altında grupla; ana yorumu silinmiş yanıt üstte kalır
              const ids = new Set(comments.map((x) => x.id));
              const roots = comments.filter(
                (x) => !x.replyTo || !ids.has(x.replyTo.id),
              );
              const repliesOf = (id: string) =>
                comments.filter((x) => x.replyTo?.id === id);
              return roots.map((c) => (
                <div key={c.id} className="flex flex-col gap-2">
                  <CommentBubble
                    c={c}
                    post={post}
                    profile={profile}
                    onReply={startReply}
                    onError={onError}
                  />
                  {repliesOf(c.id).length > 0 && (
                    <div className="ml-10 flex flex-col gap-2 border-l-2 border-line pl-3">
                      {repliesOf(c.id).map((r) => (
                        <CommentBubble
                          key={r.id}
                          c={r}
                          post={post}
                          profile={profile}
                          onReply={startReply}
                          onError={onError}
                          small
                        />
                      ))}
                    </div>
                  )}
                </div>
              ));
            })()
          )}

          {replyTo && (
            <div className="-mb-1 flex items-center gap-2 text-xs text-muted">
              <CornerDownRight className="size-3.5" aria-hidden />
              <span>{f.replyingTo(replyTo.authorName)}</span>
              <button
                type="button"
                onClick={() => {
                  setReplyTo(null);
                  setText("");
                  mention.reset();
                }}
                className="font-semibold text-brand hover:underline"
              >
                {f.cancel}
              </button>
            </div>
          )}
          <form onSubmit={onComment} className="flex items-center gap-2">
            <label htmlFor={`c-${post.id}`} className="sr-only">
              {f.commentPlaceholder}
            </label>
            <div className="relative flex-1">
              <input
                id={`c-${post.id}`}
                ref={commentRef}
                value={text}
                onChange={(e) => setText(e.target.value)}
                {...mention.bind}
                onKeyDown={(e) => void mention.handleKey(e)}
                maxLength={COMMENT_MAX}
                placeholder={
                  replyTo ? f.replyPlaceholder : f.commentPlaceholder
                }
                className="h-10 w-full rounded-xl border border-line bg-surface px-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
              />
              {mention.menu}
            </div>
            <button
              type="submit"
              disabled={busy || !text.trim()}
              aria-label={f.send}
              className="grid size-10 place-items-center rounded-xl bg-brand text-brand-foreground disabled:opacity-50"
            >
              <SendHorizontal className="size-4" aria-hidden />
            </button>
          </form>
        </div>
      )}
    </article>
  );
}

/* ------------------------------------------------------------------ */

function Attachments({ items }: { items: PostAttachment[] }) {
  const { t } = useI18n();
  const f = t.feed;
  const images = items.filter((a) => a.type === "image");
  const files = items.filter((a) => a.type === "file");
  if (!items.length) return null;

  return (
    <div className="mt-3 flex flex-col gap-2">
      {images.length > 0 && (
        <div
          className={cn(
            "grid gap-1 overflow-hidden rounded-xl",
            images.length > 1 && "grid-cols-2",
            images.length === 3 && "grid-rows-2",
          )}
        >
          {images.map((img, i) => (
            <a
              key={img.path}
              href={img.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={f.openImage}
              className={cn(
                "block bg-line",
                images.length === 1 ? "max-h-[520px]" : "aspect-square",
                images.length === 3 && i === 0 && "row-span-2 aspect-auto",
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={img.url}
                alt=""
                loading="lazy"
                decoding="async"
                className={cn(
                  "size-full object-cover",
                  images.length === 1 && "max-h-[520px] w-full",
                )}
              />
            </a>
          ))}
        </div>
      )}
      {files.map((file) => (
        <a
          key={file.path}
          href={file.url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-3 rounded-xl border border-line bg-background px-3 py-2.5 transition-colors hover:border-brand"
        >
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-brand-soft">
            <FileText className="size-5 text-brand" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium">
              {file.name}
            </span>
            <span className="block text-xs text-muted">
              {file.name.split(".").pop()?.toUpperCase()} ·{" "}
              {(file.size / 1024 / 1024).toFixed(1)} MB
            </span>
          </span>
          <Download className="size-4 shrink-0 text-muted" aria-hidden />
        </a>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */

function CommentBubble({
  c,
  post,
  profile,
  onReply,
  onError,
  small = false,
}: {
  c: Comment;
  post: Post;
  profile: UserProfile;
  onReply: (c: Comment) => void;
  onError: (msg: string) => void;
  small?: boolean;
}) {
  const { isModerator } = useAuth();
  const { t, locale } = useI18n();
  const f = t.feed;
  const confirm = useConfirm();
  const cd = c.createdAt?.toDate();
  return (
    <div className="flex gap-2.5">
      <Link href={`/profile/${c.authorId}`} className="shrink-0">
        <Avatar
          name={c.authorName}
          uid={c.authorId}
          className={small ? "size-7 text-[10px]" : "size-8 text-xs"}
        />
      </Link>
      <div className="min-w-0 flex-1">
        <div className="rounded-xl bg-line/40 px-3 py-2">
          <div className="flex items-baseline gap-2">
            <Link
              href={`/profile/${c.authorId}`}
              className="truncate text-xs font-semibold hover:text-brand hover:underline"
            >
              {c.authorName || t.common.deletedUser}
            </Link>
            <OfficialBadge uid={c.authorId} />
            <p className="text-[11px] text-muted">
              {cd ? relativeTime(cd, locale, f.justNow) : f.justNow}
            </p>
            {(c.authorId === profile.uid || isModerator) && (
              <button
                type="button"
                aria-label={f.delete}
                onClick={async () => {
                  if (!(await confirm(f.deleteCommentConfirm))) return;
                  try {
                    await deleteComment(post, c.id);
                  } catch (err) {
                    onError(authErrorMessage(err, t));
                  }
                }}
                className="ml-auto text-muted hover:text-danger"
              >
                <Trash2 className="size-3.5" aria-hidden />
              </button>
            )}
            <ReportButton
              compact
              className="ml-auto"
              target={{
                type: "comment",
                path: `posts/${post.id}/comments/${c.id}`,
                authorId: c.authorId,
              }}
            />
          </div>
          <p className="mt-0.5 whitespace-pre-wrap break-words text-sm">
            <MentionText text={c.text} mentions={c.mentions} />
          </p>
        </div>
        <button
          type="button"
          onClick={() => onReply(c)}
          className="ml-3 mt-0.5 text-[11px] font-semibold text-muted hover:text-brand"
        >
          {f.reply}
        </button>
      </div>
    </div>
  );
}
