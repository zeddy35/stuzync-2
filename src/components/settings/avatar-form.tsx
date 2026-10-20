"use client";

import { useEffect, useRef, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { Camera, Trash2 } from "lucide-react";
import { useAuth } from "@/contexts/auth-provider";
import { useI18n } from "@/i18n/provider";
import { firestore } from "@/lib/firebase/client";
import { authErrorMessage } from "@/lib/auth-errors";
import {
  AVATAR_TYPES,
  removeAvatar,
  uploadAvatar,
  validateAvatar,
} from "@/lib/avatar";
import { forgetPhoto } from "@/lib/user-photos";
import type { UserProfile } from "@/lib/types";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/cn";

type Phase =
  "idle" | "uploading" | "reviewing" | "approved" | "rejected" | "error";

export function AvatarForm({ profile }: { profile: UserProfile }) {
  const { refreshProfile } = useAuth();
  const { t } = useI18n();
  const ph = t.settings.photo;
  const input = useRef<HTMLInputElement>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [pendingFile, setPendingFile] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [photoURL, setPhotoURL] = useState<string | null>(
    profile.photoURL ?? null,
  );

  // Yapay zekanın kararını canlı bekle
  useEffect(() => {
    if (!pendingFile) return;
    const timeout = setTimeout(() => {
      setPhase("error");
      setPendingFile(null);
    }, 60_000);
    const unsub = onSnapshot(doc(firestore(), "users", profile.uid), (s) => {
      const d = s.data() as UserProfile | undefined;
      if (!d || d.photoFile !== pendingFile || !d.photoStatus) return;
      clearTimeout(timeout);
      setPendingFile(null);
      setPhase(d.photoStatus);
      if (d.photoStatus === "approved") {
        setPhotoURL(d.photoURL ?? null);
        forgetPhoto(profile.uid);
        void refreshProfile();
      }
    });
    return () => {
      clearTimeout(timeout);
      unsub();
    };
  }, [pendingFile, profile.uid, refreshProfile]);

  async function onPick(file: File | undefined) {
    if (!file) return;
    setMessage(null);
    const invalid = validateAvatar(file);
    if (invalid) {
      setPhase("idle");
      setMessage(ph[invalid]);
      return;
    }
    setPhase("uploading");
    try {
      const name = await uploadAvatar(profile.uid, file);
      setPendingFile(name);
      setPhase("reviewing");
    } catch (err) {
      setPhase("idle");
      setMessage(authErrorMessage(err, t));
    } finally {
      if (input.current) input.current.value = "";
    }
  }

  async function onRemove() {
    setMessage(null);
    try {
      await removeAvatar(profile.uid);
      setPhotoURL(null);
      setPhase("idle");
      forgetPhoto(profile.uid);
      await refreshProfile();
    } catch (err) {
      setMessage(authErrorMessage(err, t));
    }
  }

  const busy = phase === "uploading" || phase === "reviewing";
  const status =
    message ??
    (phase === "uploading"
      ? ph.uploading
      : phase === "reviewing"
        ? ph.reviewing
        : phase === "approved"
          ? ph.approved
          : phase === "rejected"
            ? ph.rejected
            : phase === "error"
              ? ph.error
              : null);
  const bad = !!message || phase === "rejected" || phase === "error";

  return (
    <section className="mt-6 rounded-2xl border border-line bg-surface p-5">
      <h2 className="font-semibold">{ph.title}</h2>
      <p className="mt-1 text-sm text-muted">{ph.hint}</p>
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <Avatar
          name={profile.displayName}
          src={photoURL}
          className={cn("size-20 text-2xl", busy && "animate-pulse")}
        />
        <div className="flex flex-wrap gap-2">
          <input
            ref={input}
            type="file"
            accept={AVATAR_TYPES.join(",")}
            className="sr-only"
            id="avatar-input"
            disabled={busy || profile.banned}
            onChange={(e) => onPick(e.target.files?.[0])}
          />
          <label
            htmlFor="avatar-input"
            className={cn(
              "flex cursor-pointer items-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-brand-foreground transition-colors hover:bg-brand-dark",
              (busy || profile.banned) && "pointer-events-none opacity-50",
            )}
          >
            <Camera className="size-4" aria-hidden />
            {photoURL ? ph.change : ph.upload}
          </label>
          {photoURL && (
            <button
              type="button"
              onClick={onRemove}
              disabled={busy}
              className="flex items-center gap-1.5 rounded-lg border border-line px-4 py-2 text-sm font-medium hover:bg-line/40 disabled:opacity-50"
            >
              <Trash2 className="size-4" aria-hidden />
              {ph.remove}
            </button>
          )}
        </div>
      </div>
      {status && (
        <p
          role="status"
          className={cn(
            "mt-3 text-sm",
            bad
              ? "text-danger"
              : phase === "approved"
                ? "text-success"
                : "text-muted",
          )}
        >
          {status}
        </p>
      )}
    </section>
  );
}
