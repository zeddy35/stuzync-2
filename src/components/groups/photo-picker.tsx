"use client";

import { useEffect, useRef, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { Camera, Trash2 } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { firestore } from "@/lib/firebase/client";
import { authErrorMessage } from "@/lib/auth-errors";
import { AVATAR_TYPES, validateAvatar } from "@/lib/avatar";
import { removeGroupPhoto, uploadGroupPhoto } from "@/lib/groups";
import { GroupAvatar } from "@/components/groups/group-avatar";
import { cn } from "@/lib/cn";

type Phase =
  "idle" | "uploading" | "reviewing" | "approved" | "rejected" | "error";

/** Topluluk ya da kanal fotoğrafı yükleyici (yapay zeka onayını canlı bekler). */
export function PhotoPicker({
  groupId,
  channelId = null,
  photoURL,
  kind,
}: {
  groupId: string;
  channelId?: string | null;
  photoURL?: string | null;
  kind: "class" | "community" | "channel" | "announcement";
}) {
  const { t } = useI18n();
  const ph = t.groups.photo;
  const input = useRef<HTMLInputElement>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [pending, setPending] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!pending) return;
    const ref = channelId
      ? doc(firestore(), "groups", groupId, "channels", channelId)
      : doc(firestore(), "groups", groupId);
    const timeout = setTimeout(() => {
      setPending(null);
      setPhase("error");
    }, 60_000);
    const unsub = onSnapshot(ref, (s) => {
      const d = s.data();
      if (!d || d.photoFile !== pending || !d.photoStatus) return;
      clearTimeout(timeout);
      setPending(null);
      setPhase(d.photoStatus);
    });
    return () => {
      clearTimeout(timeout);
      unsub();
    };
  }, [pending, groupId, channelId]);

  async function pick(file?: File) {
    if (!file) return;
    setMsg(null);
    if (validateAvatar(file)) return setMsg(ph.badType);
    setPhase("uploading");
    try {
      setPending(await uploadGroupPhoto(groupId, channelId, file));
      setPhase("reviewing");
    } catch (err) {
      setPhase("idle");
      setMsg(authErrorMessage(err, t));
    } finally {
      if (input.current) input.current.value = "";
    }
  }

  const busy = phase === "uploading" || phase === "reviewing";
  const text =
    msg ??
    (busy
      ? ph.reviewing
      : phase === "approved"
        ? ph.approved
        : phase === "rejected"
          ? ph.rejected
          : phase === "error"
            ? ph.error
            : null);

  return (
    <div className="flex flex-wrap items-center gap-3">
      <GroupAvatar
        src={photoURL}
        kind={kind}
        className={cn("size-14", busy && "animate-pulse")}
      />
      <input
        ref={input}
        type="file"
        accept={AVATAR_TYPES.join(",")}
        className="sr-only"
        onChange={(e) => pick(e.target.files?.[0])}
      />
      <button
        type="button"
        disabled={busy}
        onClick={() => input.current?.click()}
        className="flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-xs font-medium hover:bg-line/40 disabled:opacity-50"
      >
        <Camera className="size-3.5" aria-hidden />
        {photoURL ? ph.change : ph.upload}
      </button>
      {photoURL && !busy && (
        <button
          type="button"
          onClick={async () => {
            try {
              await removeGroupPhoto(groupId, channelId);
              setPhase("idle");
            } catch (err) {
              setMsg(authErrorMessage(err, t));
            }
          }}
          className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs text-muted hover:bg-danger/10 hover:text-danger"
        >
          <Trash2 className="size-3.5" aria-hidden />
          {ph.remove}
        </button>
      )}
      {text && (
        <p
          className={cn(
            "w-full text-xs",
            msg || phase === "rejected" || phase === "error"
              ? "text-danger"
              : phase === "approved"
                ? "text-success"
                : "text-muted",
          )}
        >
          {text}
        </p>
      )}
    </div>
  );
}
