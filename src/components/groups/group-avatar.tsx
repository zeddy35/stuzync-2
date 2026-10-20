"use client";

import { useState } from "react";
import { BookOpen, Hash, Megaphone, Users } from "lucide-react";
import { cn } from "@/lib/cn";

/** Topluluk / kanal görseli: fotoğraf varsa o, yoksa türüne uygun ikon. */
export function GroupAvatar({
  src,
  kind = "community",
  className,
}: {
  src?: string | null;
  kind?: "class" | "community" | "channel" | "announcement";
  className?: string;
}) {
  const [failed, setFailed] = useState<string | null>(null);
  const base = cn(
    "grid size-9 shrink-0 place-items-center overflow-hidden rounded-xl",
    className,
  );
  if (src && failed !== src)
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt=""
        aria-hidden
        loading="lazy"
        onError={() => setFailed(src)}
        className={cn(base, "bg-line object-cover")}
      />
    );
  const Icon =
    kind === "class"
      ? BookOpen
      : kind === "channel"
        ? Hash
        : kind === "announcement"
          ? Megaphone
          : Users;
  return (
    <span className={cn(base, "bg-brand-soft")}>
      <Icon className="size-[45%] text-brand" aria-hidden />
    </span>
  );
}
