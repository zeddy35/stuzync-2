"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";
import { useUserPhoto } from "@/lib/user-photos";

/**
 * Profil fotoğrafı varsa onu, yoksa (ya da yüklenemezse) isimden baş harfleri gösterir.
 * - src: fotoğraf bağlantısı biliniyorsa doğrudan
 * - uid: bilinmiyorsa kullanıcı belgesinden (önbellekli) okunur
 */
export function Avatar({
  name,
  src,
  uid,
  className,
}: {
  name: string;
  src?: string | null;
  uid?: string;
  className?: string;
}) {
  const looked = useUserPhoto(src === undefined ? uid : undefined);
  const url = src === undefined ? looked : src;
  const [failed, setFailed] = useState<string | null>(null);

  const base = cn(
    "grid size-10 shrink-0 place-items-center rounded-full",
    className,
  );

  if (url && failed !== url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={url}
        alt=""
        aria-hidden
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setFailed(url)}
        className={cn(base, "bg-line object-cover")}
      />
    );
  }

  const initials =
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toLocaleUpperCase("tr"))
      .join("") || "?";
  let hash = 0;
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  const hue = 160 + (hash % 60); // turkuaz-yeşil aralığında, marka ile uyumlu
  return (
    <span
      aria-hidden
      className={cn(base, "text-sm font-semibold text-white")}
      style={{ backgroundColor: `hsl(${hue} 55% 34%)` }}
    >
      {initials}
    </span>
  );
}
