"use client";

import { useEffect, useState } from "react";
import { getUserEmail } from "@/lib/moderation/restrictions";

/**
 * Moderatör / yönetici ekranları için: kişinin e-postasını gizli belgeden okur.
 * E-posta öğrencilere açık profilde tutulmaz.
 */
export function UserEmail({ uid }: { uid: string }) {
  const [email, setEmail] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    getUserEmail(uid)
      .then((e) => alive && setEmail(e))
      .catch(() => alive && setEmail(null));
    return () => {
      alive = false;
    };
  }, [uid]);

  return <>{email ?? "…"}</>;
}
