"use client";

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { deleteObject, ref } from "firebase/storage";
import {
  BadgeCheck,
  FileText,
  ImagePlus,
  Paperclip,
  Smile,
  X,
} from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { useAuth } from "@/contexts/auth-provider";
import { LogoMark } from "@/components/logo";
import { useMentions } from "@/lib/mentions";
import { storage } from "@/lib/firebase/client";
import { authErrorMessage } from "@/lib/auth-errors";
import { checkAll } from "@/lib/moderation/word-filter";
import { createPost, newPostId, POST_MAX } from "@/lib/posts";
import {
  DOC_ACCEPT,
  docContentType,
  IMAGE_ACCEPT,
  isImage,
  MAX_IMAGES,
  MAX_POST_FILE,
  uploadPostAttachments,
} from "@/lib/post-media";
import type { PostAttachment, UserProfile } from "@/lib/types";
import { Avatar } from "@/components/ui/avatar";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

const EMOJIS = [
  "😀",
  "😂",
  "🥲",
  "😊",
  "😍",
  "🤩",
  "😎",
  "🤔",
  "😅",
  "😭",
  "😴",
  "🤯",
  "🥳",
  "😤",
  "🙏",
  "👏",
  "👍",
  "👋",
  "💪",
  "🙌",
  "🔥",
  "✨",
  "🎉",
  "❤️",
  "💚",
  "💡",
  "📚",
  "📝",
  "📎",
  "📅",
  "📢",
  "🎓",
  "💻",
  "🧠",
  "🚀",
  "🎮",
  "☕",
  "🍕",
  "⚽",
  "🏆",
];

export interface ComposerHandle {
  focus: () => void;
}

export const Composer = forwardRef<ComposerHandle, { profile: UserProfile }>(
  function Composer({ profile }, handle) {
    const { t } = useI18n();
    const f = t.feed;
    const c = f.composer;
    const area = useRef<HTMLTextAreaElement>(null);
    const imgInput = useRef<HTMLInputElement>(null);
    const docInput = useRef<HTMLInputElement>(null);
    const [text, setText] = useState("");
    const [images, setImages] = useState<File[]>([]);
    const [previews, setPreviews] = useState<string[]>([]);
    const [file, setFile] = useState<File | null>(null);
    const [emojiOpen, setEmojiOpen] = useState(false);
    const [busy, setBusy] = useState(false);
    const { isAdmin } = useAuth();
    const [official, setOfficial] = useState(false);
    const mention = useMentions(profile, text, setText, area);
    const [error, setError] = useState<string | null>(null);

    useImperativeHandle(handle, () => ({ focus: () => area.current?.focus() }));

    // Önizleme bağlantıları (bellek sızıntısı olmasın diye temizlenir)
    useEffect(() => {
      const urls = images.map((i) => URL.createObjectURL(i));
      setPreviews(urls);
      return () => urls.forEach((u) => URL.revokeObjectURL(u));
    }, [images]);

    function addImages(list: FileList | null) {
      setError(null);
      const picked = Array.from(list ?? []);
      if (picked.some((p) => !isImage(p))) setError(c.badImage);
      if (picked.some((p) => p.size > MAX_POST_FILE)) setError(c.tooLarge);
      const ok = picked.filter((p) => isImage(p) && p.size <= MAX_POST_FILE);
      const next = [...images, ...ok];
      if (next.length > MAX_IMAGES) setError(c.maxImages(MAX_IMAGES));
      setImages(next.slice(0, MAX_IMAGES));
    }

    function pickDoc(list: FileList | null) {
      setError(null);
      const d = list?.[0];
      if (!d) return;
      if (!docContentType(d)) return setError(c.badDoc);
      if (d.size > MAX_POST_FILE) return setError(c.tooLarge);
      setFile(d);
    }

    function insertEmoji(e: string) {
      const el = area.current;
      if (!el) return setText((v) => v + e);
      const start = el.selectionStart ?? text.length;
      const end = el.selectionEnd ?? text.length;
      const next = text.slice(0, start) + e + text.slice(end);
      setText(next.slice(0, POST_MAX));
      requestAnimationFrame(() => {
        el.focus();
        el.setSelectionRange(start + e.length, start + e.length);
      });
    }

    async function onSubmit(e: FormEvent) {
      e.preventDefault();
      const hasMedia = images.length > 0 || !!file;
      if (!text.trim() && !hasMedia) return;
      if (!checkAll(text, file?.name).ok) return setError(t.moderation.blocked);
      setBusy(true);
      setError(null);
      const postId = newPostId();
      let uploaded: PostAttachment[] = [];
      try {
        uploaded = await uploadPostAttachments(
          profile.uid,
          postId,
          images,
          file,
        );
        await createPost(
          profile,
          text,
          uploaded,
          postId,
          isAdmin && official,
          mention.finalMentions(text),
        );
        setText("");
        mention.reset();
        setImages([]);
        setFile(null);
        setEmojiOpen(false);
      } catch (err) {
        // Gönderi oluşmadıysa yüklenen ekleri geri sil (yetim dosya kalmasın)
        await Promise.all(
          uploaded.map((a) =>
            deleteObject(ref(storage(), a.path)).catch(() => {}),
          ),
        );
        setError(
          err instanceof Error && err.message === "badType"
            ? c.badDoc
            : authErrorMessage(err, t),
        );
      } finally {
        setBusy(false);
      }
    }

    const canSend = (text.trim() || images.length > 0 || file) && !busy;
    const tool =
      "grid size-9 place-items-center rounded-lg text-muted transition-colors hover:bg-brand-soft hover:text-brand disabled:opacity-40";

    return (
      <form
        onSubmit={onSubmit}
        className="rounded-2xl border border-line bg-surface p-4"
      >
        <div className="flex gap-3">
          {isAdmin && official ? (
            <LogoMark className="size-10 shrink-0" />
          ) : (
            <Avatar name={profile.displayName} src={profile.photoURL ?? null} />
          )}
          <label htmlFor="composer" className="sr-only">
            {f.placeholder}
          </label>
          <div className="relative flex-1">
            <textarea
              id="composer"
              ref={area}
              value={text}
              onChange={(e) => setText(e.target.value)}
              {...mention.bind}
              onKeyDown={(e) => void mention.handleKey(e)}
              maxLength={POST_MAX}
              rows={images.length || file ? 2 : 3}
              placeholder={f.placeholder}
              className="min-h-14 w-full resize-none bg-transparent text-[15px] outline-none placeholder:text-muted"
            />
            {mention.menu}
          </div>
        </div>

        {/* Görsel önizlemeleri */}
        {previews.length > 0 && (
          <div className="mt-3 grid grid-cols-4 gap-2 sm:pl-[52px]">
            {previews.map((src, i) => (
              <div
                key={src}
                className="relative aspect-square overflow-hidden rounded-xl bg-line"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt="" className="size-full object-cover" />
                <button
                  type="button"
                  aria-label={c.remove}
                  onClick={() => setImages((v) => v.filter((_, j) => j !== i))}
                  className="absolute right-1 top-1 grid size-6 place-items-center rounded-full bg-foreground/70 text-white hover:bg-foreground"
                >
                  <X className="size-3.5" aria-hidden />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Dosya önizlemesi */}
        {file && (
          <div className="mt-3 flex items-center gap-3 rounded-xl border border-line bg-background px-3 py-2 sm:ml-[52px]">
            <FileText className="size-5 shrink-0 text-brand" aria-hidden />
            <span className="min-w-0 flex-1 truncate text-sm">{file.name}</span>
            <span className="text-xs text-muted">
              {(file.size / 1024 / 1024).toFixed(1)} MB
            </span>
            <button
              type="button"
              aria-label={c.remove}
              onClick={() => setFile(null)}
              className="grid size-6 place-items-center rounded-full text-muted hover:bg-line"
            >
              <X className="size-3.5" aria-hidden />
            </button>
          </div>
        )}

        {/* Emoji seçici */}
        {emojiOpen && (
          <div className="mt-3 grid grid-cols-8 gap-1 rounded-xl border border-line bg-background p-2 sm:ml-[52px] sm:grid-cols-10">
            {EMOJIS.map((e) => (
              <button
                key={e}
                type="button"
                onClick={() => insertEmoji(e)}
                className="grid aspect-square place-items-center rounded-lg text-xl hover:bg-surface"
              >
                {e}
              </button>
            ))}
          </div>
        )}

        {error && (
          <div className="mt-3">
            <Alert>{error}</Alert>
          </div>
        )}

        <div className="mt-3 flex items-center gap-1 border-t border-line pt-3">
          <input
            ref={imgInput}
            type="file"
            accept={IMAGE_ACCEPT}
            multiple
            className="sr-only"
            onChange={(e) => {
              addImages(e.target.files);
              e.target.value = "";
            }}
          />
          <input
            ref={docInput}
            type="file"
            accept={DOC_ACCEPT}
            className="sr-only"
            onChange={(e) => {
              pickDoc(e.target.files);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            className={tool}
            aria-label={c.image}
            title={c.image}
            disabled={busy || images.length >= MAX_IMAGES}
            onClick={() => imgInput.current?.click()}
          >
            <ImagePlus className="size-5" aria-hidden />
          </button>
          <button
            type="button"
            className={tool}
            aria-label={c.file}
            title={c.file}
            disabled={busy || !!file}
            onClick={() => docInput.current?.click()}
          >
            <Paperclip className="size-5" aria-hidden />
          </button>
          <button
            type="button"
            className={cn(tool, emojiOpen && "bg-brand-soft text-brand")}
            aria-label={c.emoji}
            aria-expanded={emojiOpen}
            title={c.emoji}
            disabled={busy}
            onClick={() => setEmojiOpen((v) => !v)}
          >
            <Smile className="size-5" aria-hidden />
          </button>

          {isAdmin && (
            <button
              type="button"
              aria-pressed={official}
              onClick={() => setOfficial((v) => !v)}
              title={c.asOfficialHint}
              className={cn(
                "ml-1 flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors",
                official
                  ? "border-brand bg-brand text-brand-foreground"
                  : "border-line text-muted hover:border-brand hover:text-brand",
              )}
            >
              <BadgeCheck className="size-3.5" aria-hidden />
              {c.asOfficial}
            </button>
          )}

          <div className="ml-auto flex items-center gap-3">
            {text.length > POST_MAX * 0.8 && (
              <span className="text-xs text-muted">
                {text.length}/{POST_MAX}
              </span>
            )}
            <Button type="submit" className="h-9 px-5" disabled={!canSend}>
              {busy
                ? images.length || file
                  ? c.uploading
                  : f.sharing
                : f.share}
            </Button>
          </div>
        </div>
      </form>
    );
  },
);
