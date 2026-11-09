"use client";

import { useConfirm } from "@/components/ui/confirm-dialog";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { onSnapshot } from "firebase/firestore";
import {
  Hash,
  Lock,
  Megaphone,
  Pencil,
  Plus,
  SendHorizontal,
  Trash2,
} from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { authErrorMessage } from "@/lib/auth-errors";
import { checkAll, checkText } from "@/lib/moderation/word-filter";
import { GroupAvatar } from "@/components/groups/group-avatar";
import { PhotoPicker } from "@/components/groups/photo-picker";
import {
  channelMessagesQuery,
  channelsQuery,
  createChannel,
  deleteChannel,
  deleteMessage,
  isGroupAdmin,
  sendMessage,
  toChannel,
  toMessage,
  updateChannel,
} from "@/lib/groups";
import type { Channel, Group, Message, UserProfile } from "@/lib/types";
import { ReportButton } from "@/components/moderation/report-button";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

/**
 * Grup sohbeti + kanallar (WhatsApp topluluğu gibi alt gruplar).
 * "genel" kanal her grupta vardır (eski groups/{id}/messages). Diğerleri channels altında.
 */
export function ChatPanel({
  group,
  profile,
}: {
  group: Group;
  profile: UserProfile;
}) {
  const { t, locale } = useI18n();
  const c = t.groups.chat;
  const ch = t.groups.channels;
  const confirm = useConfirm();
  const admin = isGroupAdmin(group, profile.uid);
  const [channels, setChannels] = useState<Channel[]>([]);
  const [active, setActive] = useState<string | null>(null); // null = genel
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<{
    id?: string;
    name: string;
    adminOnly: boolean;
    description: string;
  } | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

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
        channelsQuery(group.id),
        (s) => setChannels(s.docs.map(toChannel)),
        () => setChannels([]),
      ),
    [group.id],
  );

  // Seçili kanal silindiyse genele dön
  useEffect(() => {
    if (active && !channels.some((x) => x.id === active)) setActive(null);
  }, [channels, active]);

  useEffect(() => {
    setMessages([]);
    return onSnapshot(
      channelMessagesQuery(group.id, active),
      (s) => setMessages(s.docs.map(toMessage).reverse()),
      (err) => setError(authErrorMessage(err, t)),
    );
  }, [group.id, active, t]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const current = channels.find((x) => x.id === active) ?? null;
  const canWrite = !current?.adminOnly || admin;

  async function onSend(e?: FormEvent) {
    e?.preventDefault();
    if (!text.trim() || !canWrite) return;
    if (!checkText(text).ok) return setError(t.moderation.blocked);
    const draft = text;
    setText("");
    setError(null);
    try {
      await sendMessage(profile, group.id, draft, active);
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

  async function saveChannel(e: FormEvent) {
    e.preventDefault();
    if (!form) return;
    const name = form.name.trim().replace(/^#/, "");
    if (!name) return;
    if (!checkAll(name, form.description).ok)
      return setError(t.moderation.blocked);
    setError(null);
    try {
      if (form.id)
        await updateChannel(
          group.id,
          form.id,
          name,
          form.adminOnly,
          form.description,
        );
      else
        setActive(
          await createChannel(
            profile,
            group.id,
            name,
            form.adminOnly,
            form.description,
          ),
        );
      setForm(null);
    } catch (err) {
      setError(authErrorMessage(err, t));
    }
  }

  async function removeChannel(x: Channel) {
    if (!(await confirm(ch.removeConfirm(x.name)))) return;
    try {
      await deleteChannel(group.id, x.id);
      setActive(null);
    } catch (err) {
      setError(authErrorMessage(err, t));
    }
  }

  const chip = (selected: boolean) =>
    cn(
      "flex w-full items-center gap-1.5 truncate rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors",
      selected
        ? "bg-brand-soft font-semibold text-brand"
        : "text-muted hover:bg-line/40 hover:text-foreground",
    );

  const list = [
    { id: null as string | null, name: ch.general, adminOnly: false },
    ...channels,
  ];

  return (
    <div className="flex min-h-0 flex-1 flex-col md:flex-row">
      {/* Kanal listesi: masaüstünde solda, mobilde üstte yatay */}
      <aside className="-mx-3 border-b border-line px-3 py-2 sm:-mx-4 sm:px-4 md:mx-0 md:w-48 md:shrink-0 md:border-b-0 md:border-r md:py-3 md:pl-0 md:pr-3">
        <p className="mb-1 hidden px-2.5 text-[11px] font-semibold uppercase tracking-wide text-muted md:block">
          {ch.title}
        </p>
        <ul className="flex gap-1 overflow-x-auto md:flex-col md:overflow-visible">
          {list.map((x) => (
            <li key={x.id ?? "genel"} className="shrink-0 md:shrink">
              <button
                type="button"
                onClick={() => setActive(x.id)}
                className={chip(active === x.id)}
              >
                {"photoURL" in x && x.photoURL ? (
                  <GroupAvatar src={x.photoURL} className="size-5 rounded-md" />
                ) : x.adminOnly ? (
                  <Megaphone className="size-3.5 shrink-0" aria-hidden />
                ) : (
                  <Hash className="size-3.5 shrink-0" aria-hidden />
                )}
                <span className="truncate">{x.name}</span>
              </button>
            </li>
          ))}
          {admin && (
            <li className="shrink-0 md:shrink">
              <button
                type="button"
                onClick={() =>
                  setForm({ name: "", adminOnly: false, description: "" })
                }
                className="flex w-full items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium text-brand hover:bg-brand-soft"
              >
                <Plus className="size-3.5" aria-hidden />
                {ch.add}
              </button>
            </li>
          )}
        </ul>
      </aside>

      <div className="flex min-h-0 flex-1 flex-col md:pl-4">
        {/* Kanal başlığı + yönetici araçları */}
        {current && (
          <div className="flex items-center gap-2.5 border-b border-line py-2">
            <GroupAvatar
              src={current.photoURL}
              kind={current.adminOnly ? "announcement" : "channel"}
              className="size-8 rounded-lg"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">#{current.name}</p>
              {current.description && (
                <p className="truncate text-xs text-muted">
                  {current.description}
                </p>
              )}
            </div>
            {admin && (
              <>
                <button
                  type="button"
                  aria-label={ch.edit}
                  title={ch.edit}
                  onClick={() =>
                    setForm({
                      id: current.id,
                      name: current.name,
                      adminOnly: current.adminOnly,
                      description: current.description ?? "",
                    })
                  }
                  className="grid size-7 place-items-center rounded-lg text-muted hover:bg-line/40"
                >
                  <Pencil className="size-3.5" aria-hidden />
                </button>
                <button
                  type="button"
                  aria-label={ch.remove}
                  title={ch.remove}
                  onClick={() => removeChannel(current)}
                  className="grid size-7 place-items-center rounded-lg text-muted hover:bg-danger/10 hover:text-danger"
                >
                  <Trash2 className="size-3.5" aria-hidden />
                </button>
              </>
            )}
          </div>
        )}

        {/* Kanal oluştur / düzenle */}
        {form && (
          <form
            onSubmit={saveChannel}
            className="mt-3 flex flex-col gap-2 rounded-xl border border-line bg-surface p-3"
          >
            <div className="flex items-center gap-1.5 rounded-lg border border-line px-2.5 focus-within:border-brand">
              <Hash className="size-4 text-muted" aria-hidden />
              <input
                autoFocus
                value={form.name}
                maxLength={40}
                placeholder={ch.namePlaceholder}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="h-9 flex-1 bg-transparent text-sm outline-none"
              />
            </div>
            <textarea
              value={form.description}
              maxLength={200}
              rows={2}
              placeholder={ch.descriptionPlaceholder}
              onChange={(e) =>
                setForm({ ...form, description: e.target.value })
              }
              className="resize-none rounded-lg border border-line bg-background px-2.5 py-2 text-sm outline-none focus:border-brand focus:bg-surface"
            />
            {form.id && (
              <PhotoPicker
                groupId={group.id}
                channelId={form.id}
                photoURL={channels.find((x) => x.id === form.id)?.photoURL}
                kind={form.adminOnly ? "announcement" : "channel"}
              />
            )}
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.adminOnly}
                onChange={(e) =>
                  setForm({ ...form, adminOnly: e.target.checked })
                }
                className="size-4 accent-[var(--brand)]"
              />
              {ch.adminOnly}
            </label>
            <div className="flex gap-2">
              <Button
                type="submit"
                className="h-8 px-3 text-sm"
                disabled={!form.name.trim()}
              >
                {form.id ? ch.save : ch.create}
              </Button>
              <button
                type="button"
                onClick={() => setForm(null)}
                className="h-8 rounded-lg border border-line px-3 text-sm hover:bg-line/40"
              >
                {ch.cancel}
              </button>
            </div>
          </form>
        )}

        {error && (
          <div className="mt-3">
            <Alert>{error}</Alert>
          </div>
        )}

        <div className="flex-1 overflow-y-auto py-3" aria-live="polite">
          {messages.length === 0 ? (
            <p className="mt-16 text-center text-sm text-muted">{c.empty}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {messages.map((m, i) => {
                const mine = m.authorId === profile.uid;
                const date = m.createdAt?.toDate();
                const prev = messages[i - 1];
                const prevDate = prev?.createdAt?.toDate();
                const showDay =
                  date &&
                  (!prevDate ||
                    prevDate.toDateString() !== date.toDateString());
                const showName = !mine && prev?.authorId !== m.authorId;
                return (
                  <li key={m.id} className="group/msg flex flex-col">
                    {showDay && (
                      <span className="my-3 self-center rounded-full bg-line/60 px-3 py-0.5 text-xs text-muted">
                        {dayFmt.format(date)}
                      </span>
                    )}
                    <div
                      className={cn(
                        "max-w-[80%] rounded-2xl px-3.5 py-2 text-sm",
                        mine
                          ? "self-end rounded-br-md bg-brand text-brand-foreground"
                          : "self-start rounded-bl-md border border-line bg-surface",
                      )}
                    >
                      {showName && (
                        <p className="mb-0.5 text-xs font-semibold text-brand">
                          {m.authorName || t.common.deletedUser}
                        </p>
                      )}
                      <p className="whitespace-pre-wrap break-words">
                        {m.text}
                      </p>
                      <div className="mt-0.5 flex items-center justify-end gap-1">
                        {(mine || admin) && (
                          <button
                            type="button"
                            aria-label={ch.deleteMessage}
                            title={ch.deleteMessage}
                            onClick={async () => {
                              if (!(await confirm(ch.deleteMessageConfirm)))
                                return;
                              try {
                                await deleteMessage(group.id, active, m.id);
                              } catch (err) {
                                setError(authErrorMessage(err, t));
                              }
                            }}
                            className={cn(
                              "-my-1 grid size-5 place-items-center rounded opacity-0 transition-opacity focus:opacity-100 group-hover/msg:opacity-100",
                              mine
                                ? "text-brand-foreground/70 hover:text-brand-foreground"
                                : "text-muted hover:text-danger",
                            )}
                          >
                            <Trash2 className="size-3" aria-hidden />
                          </button>
                        )}
                        {!mine && (
                          <ReportButton
                            compact
                            className="-my-1"
                            target={{
                              type: "message",
                              path: active
                                ? `groups/${group.id}/channels/${active}/messages/${m.id}`
                                : `groups/${group.id}/messages/${m.id}`,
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
                          {date ? timeFmt.format(date) : c.sending}
                        </p>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          <div ref={bottomRef} />
        </div>

        {canWrite ? (
          <form
            onSubmit={onSend}
            className="-mx-3 flex items-end gap-2 border-t border-line bg-surface px-3 py-2.5 sm:-mx-4 sm:px-4 md:ml-[-1rem]"
          >
            <label htmlFor="message" className="sr-only">
              {c.messageLabel}
            </label>
            <textarea
              id="message"
              rows={1}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={onKeyDown}
              maxLength={4000}
              placeholder={current ? `#${current.name}` : c.placeholder}
              className="max-h-32 min-h-10 flex-1 resize-none rounded-xl border border-line bg-background px-3.5 py-2 text-sm outline-none focus:border-brand focus:bg-surface focus:ring-2 focus:ring-brand/20"
            />
            <Button
              type="submit"
              className="size-10 shrink-0 px-0"
              disabled={!text.trim()}
              aria-label={c.send}
            >
              <SendHorizontal className="size-4" aria-hidden />
            </Button>
          </form>
        ) : (
          <p className="-mx-3 flex items-center justify-center gap-1.5 border-t border-line bg-surface px-3 py-3 text-center text-xs text-muted sm:-mx-4 md:ml-[-1rem]">
            <Lock className="size-3.5" aria-hidden />
            {ch.adminOnlyNotice}
          </p>
        )}
      </div>
    </div>
  );
}
