"use client";

import { useEffect, useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import { firestore } from "@/lib/firebase/client";

/**
 * Akışta yazarların profil bilgileri (fotoğraf, resmi hesap rozeti) için küçük önbellek.
 * Her kullanıcı oturum başına bir kez okunur; bu bilgiler gönderilere kopyalanmaz,
 * böylece kaldırılan/değişen fotoğraf her yerde hemen güncellenir.
 */
export interface UserMeta {
  photoURL: string | null;
  official: boolean;
  headline: string | null;
  displayName: string | null;
}
const EMPTY: UserMeta = {
  photoURL: null,
  official: false,
  headline: null,
  displayName: null,
};
const cache = new Map<string, Promise<UserMeta>>();

function loadMeta(uid: string): Promise<UserMeta> {
  let p = cache.get(uid);
  if (!p) {
    p = getDoc(doc(firestore(), "users", uid))
      .then((s) => ({
        photoURL: (s.get("photoURL") as string | undefined) ?? null,
        official: s.get("official") === true,
        headline: (s.get("headline") as string | undefined) || null,
        displayName: (s.get("displayName") as string | undefined) || null,
      }))
      .catch(() => EMPTY);
    cache.set(uid, p);
  }
  return p;
}

/** Kendi fotoğrafını değiştirince önbelleği tazele. */
export function forgetPhoto(uid: string) {
  cache.delete(uid);
}

export function useUserMeta(uid: string | undefined): UserMeta {
  const [meta, setMeta] = useState<UserMeta>(EMPTY);
  useEffect(() => {
    if (!uid) return;
    let alive = true;
    void loadMeta(uid).then((m) => alive && setMeta(m));
    return () => {
      alive = false;
    };
  }, [uid]);
  return meta;
}

export const useUserPhoto = (uid: string | undefined) =>
  useUserMeta(uid).photoURL;
