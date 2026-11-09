"use client";

import { useConfirm } from "@/components/ui/confirm-dialog";
import Link from "next/link";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { deleteDoc, doc, onSnapshot } from "firebase/firestore";
import {
  ArrowLeft,
  Lock,
  Minus,
  SendHorizontal,
  Trash2,
  X,
} from "lucide-react";
import { useAuth } from "@/contexts/auth-provider";
import { useBlocks } from "@/lib/blocks";
import { useI18n } from "@/i18n/provider";
import { firestore } from "@/lib/firebase/client";
import { authErrorMessage } from "@/lib/auth-errors";
import { checkText } from "@/lib/moderation/word-filter";
import {
  directMessagesQuery,
  markConversationRead,
  otherMember,
  sendDirectMessage,
  type Conversation,
  type DirectMessage,
} from "@/lib/dm";
import { useUserMeta } from "@/lib/user-photos";
import { Avatar } from "@/components/ui/avatar";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ReportButton } from "@/components/moderation/report-button";
import { cn } from "@/lib/cn";

/**
 * Birebir sohbet. variant="page": /messages/[id] sayfası.
 * variant="dock": sağ alttaki küçük pencere (küçült / kapat butonlarıyla).
 */
export function ChatThread({
  convId,
  variant = "page",
  onClose,
  onMinimize,
  minimized = false,
}: {
  convId: string;
  variant?: "page" | "dock";
  onClose?: () => void;
  onMinimize?: () => void;
  minimized?: boolean;
}) {
  const { profile } = useAuth();
  const { t, locale } = useI18n();
  const d = t.dm;
  const confirm = useConfirm();
  const dock = variant === "dock";
  const [conv, setConv] = useState<Conversation | null | undefined>(undefined);
  const [messages, setMessages] = useState<DirectMessage[]>([]);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const other = conv && profile ? otherMember(conv, profile.uid) : undefined;
  const { isHidden } = useBlocks();
  const blockedChat = isHidden(other);
  const meta = useUserMeta(other);
  const timeFmt = useMemo(
    () =>
      new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" }),
    [locale],
  );
  const dayFmt = useMemo(
    () => new Intl.DateTimeFormat(locale, { day: "numeric", month: "long" }),
    [locale],
  );

  useEffect(
    () =>
      onSnapshot(
        doc(firestore(), "conversations", convId),
        (s) =>
          setConv(
            s.exists()
              ? { id: s.id, ...(s.data() as Omit<Conversation, "id">) }
              : null,
          ),
        () => setConv(null),
      ),
    [convId],
  );

  const ready = !!conv;
  useEffect(() => {
    if (!ready) return;
    return onSnapshot(
      directMessagesQuery(convId),
      (s) =>
        setMessages(
          s.docs
            .map((x) => ({
              id: x.id,
              ...(x.data() as Omit<DirectMessage, "id">),
            }))
            .reverse(),
        ),
      (err) => setError(authErrorMessage(err, t)),
    );
  }, [ready, convId, t]);

  // Görüldü: pencere açıkken (küçültülmemişken) yeni mesaj gelince okundu yap
  const lastAt = conv?.lastAt?.toMillis();
  useEffect(() => {
    if (
      minimized ||
      !profile ||
      !conv ||
      !conv.lastSender ||
      conv.lastSender === profile.uid
    )
      return;
    const seen = conv.readAt?.[profile.uid]?.toMillis() ?? 0;
    if (lastAt && seen < lastAt)
      void markConversationRead(profile.uid, convId).catch(() => {});
  }, [lastAt, profile, conv, convId, minimized]);

  useEffect(() => {
    if (!minimized) bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, minimized]);

  async function onSend(e?: FormEvent) {
    e?.preventDefault();
    if (!profile || !text.trim()) return;
    if (!checkText(text).ok) return setError(t.moderation.blocked);
    const draft = text;
    setText("");
    setError(null);
    try {
      await sendDirectMessage(profile, convId, draft);
    } catch (err) {
      setText(draft);
      setError(authErrorMessage(err, t));
    }
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void onSend();
    }
  }

  const shell = dock
    ? cn(
        "pointer-events-auto flex w-80 flex-col overflow-hidden rounded-t-xl border border-b-0 border-line bg-surface shadow-xl",
        minimized ? "h-auto" : "h-[440px]",
      )
    : "mx-auto flex h-[calc(100dvh-11rem)] max-w-2xl flex-col overflow-hidden rounded-2xl border border-line bg-surface md:h-[calc(100dvh-8rem)]";

  if (!profile || conv === undefined)
    return (
      <div className={shell}>
        <p className="p-4 text-sm text-muted">{t.common.loading}</p>
      </div>
    );
  if (conv === null)
    return (
      <div className={shell}>
        <div className="p-3">
          <Alert>{d.notFound}</Alert>
        </div>
      </div>
    );

  const name = meta.displayName ?? "…";
  const seenByOther =
    other &&
    conv.lastSender === profile.uid &&
    conv.lastAt &&
    conv.readAt?.[other]
      ? conv.readAt[other].toMillis() >= conv.lastAt.toMillis()
      : false;

  return (
    <div className={shell}>
      {/* Başlık */}
      <div
        className={cn(
          "flex items-center gap-2.5 border-b border-line",
          dock ? "cursor-pointer px-2.5 py-2" : "px-3 py-2.5",
        )}
        onClick={dock ? onMinimize : undefined}
      >
        {!dock && (
          <Link
            href="/messages"
            aria-label={d.back}
            className="grid size-8 place-items-center rounded-lg text-muted hover:bg-line/40"
          >
            <ArrowLeft className="size-4" />
          </Link>
        )}
        <Link
          href={`/profile/${other}`}
          onClick={(e) => e.stopPropagation()}
          className="flex min-w-0 flex-1 items-center gap-2.5"
        >
          <Avatar
            name={name}
            src={meta.photoURL}
            className={dock ? "size-8 text-[10px]" : "size-9 text-xs"}
          />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold hover:text-brand">
              {name}
            </p>
            {meta.headline && (
              <p className="truncate text-xs text-muted">{meta.headline}</p>
            )}
          </div>
        </Link>
        {dock && (
          <>
            <button
              type="button"
              aria-label={d.minimize}
              onClick={(e) => {
                e.stopPropagation();
                onMinimize?.();
              }}
              className="grid size-7 place-items-center rounded-lg text-muted hover:bg-line/40"
            >
              <Minus className="size-4" aria-hidden />
            </button>
            <button
              type="button"
              aria-label={d.close}
              onClick={(e) => {
                e.stopPropagation();
                onClose?.();
              }}
              className="grid size-7 place-items-center rounded-lg text-muted hover:bg-line/40"
            >
              <X className="size-4" aria-hidden />
            </button>
          </>
        )}
      </div>

      {!minimized && (
        <>
          {error && (
            <div className="px-3 pt-3">
              <Alert>{error}</Alert>
            </div>
          )}

          <div
            className="flex-1 overflow-y-auto bg-background/60 px-3 py-3"
            aria-live="polite"
          >
            {messages.length === 0 ? (
              <p className="mt-12 flex items-center justify-center gap-1.5 px-4 text-center text-sm text-muted">
                <Lock className="size-3.5 shrink-0" aria-hidden />
                {d.start(name)}
              </p>
            ) : (
              <ul className="flex flex-col gap-2">
                {messages.map((m, i) => {
                  const mine = m.authorId === profile.uid;
                  const date = m.createdAt?.toDate();
                  const prevDate = messages[i - 1]?.createdAt?.toDate();
                  const showDay =
                    date &&
                    (!prevDate ||
                      prevDate.toDateString() !== date.toDateString());
                  return (
                    <li key={m.id} className="group/msg flex flex-col">
                      {showDay && (
                        <span className="my-3 self-center rounded-full bg-line/60 px-3 py-0.5 text-xs text-muted">
                          {dayFmt.format(date)}
                        </span>
                      )}
                      <div
                        className={cn(
                          "max-w-[85%] rounded-2xl px-3 py-1.5 text-sm",
                          mine
                            ? "self-end rounded-br-md bg-brand text-brand-foreground"
                            : "self-start rounded-bl-md border border-line bg-surface",
                        )}
                      >
                        <p className="whitespace-pre-wrap break-words">
                          {m.text}
                        </p>
                        <div className="mt-0.5 flex items-center justify-end gap-1">
                          {mine ? (
                            <button
                              type="button"
                              aria-label={d.delete}
                              onClick={async () =>
                                (await confirm(d.deleteConfirm)) &&
                                void deleteDoc(
                                  doc(
                                    firestore(),
                                    "conversations",
                                    convId,
                                    "messages",
                                    m.id,
                                  ),
                                )
                              }
                              className="-my-1 grid size-5 place-items-center rounded text-brand-foreground/70 opacity-0 hover:text-brand-foreground focus:opacity-100 group-hover/msg:opacity-100"
                            >
                              <Trash2 className="size-3" aria-hidden />
                            </button>
                          ) : (
                            <ReportButton
                              compact
                              className="-my-1"
                              target={{
                                type: "message",
                                path: `conversations/${convId}/messages/${m.id}`,
                                authorId: m.authorId,
                              }}
                            />
                          )}
                          <p
                            className={cn(
                              "text-[10px]",
                              mine ? "text-brand-foreground/70" : "text-muted",
                            )}
                          >
                            {date ? timeFmt.format(date) : "…"}
                          </p>
                        </div>
                      </div>
                    </li>
                  );
                })}
                {seenByOther && (
                  <li className="self-end pr-1 text-[10px] text-muted">
                    {d.seen}
                  </li>
                )}
              </ul>
            )}
            <div ref={bottomRef} />
          </div>

          {blockedChat ? (
            <p className="border-t border-line px-3 py-3 text-center text-xs text-muted">
              {t.blocks.blockedNotice}
            </p>
          ) : (
            <form
              onSubmit={onSend}
              className="flex items-end gap-2 border-t border-line px-2.5 py-2"
            >
              <textarea
                rows={1}
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={onKeyDown}
                maxLength={4000}
                placeholder={d.placeholder}
                aria-label={d.placeholder}
                className="max-h-28 min-h-9 flex-1 resize-none rounded-xl border border-line bg-background px-3 py-1.5 text-sm outline-none focus:border-brand focus:bg-surface focus:ring-2 focus:ring-brand/20"
              />
              <Button
                type="submit"
                className="size-9 shrink-0 px-0"
                disabled={!text.trim()}
                aria-label={d.send}
              >
                <SendHorizontal className="size-4" aria-hidden />
              </Button>
            </form>
          )}
        </>
      )}
    </div>
  );
}
