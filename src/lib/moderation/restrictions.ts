import {
  collection,
  doc,
  getDoc,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from "firebase/firestore";
import { firestore } from "@/lib/firebase/client";
import type { Restriction, UserProfile } from "@/lib/types";
import { nameSearchKeys } from "@/lib/search-keys";

/**
 * Kısıtlar (ban, isim kilidi) restrictions/{e-posta} belgesinde tutulur.
 * E-postaya bağlı olduğu için kişi profilini ya da hesabını silip yeniden açsa bile sürer.
 * users/{uid} belgesindeki banned / nameLocked alanları sadece görüntü içindir.
 */
export const restrictionRef = (email: string) =>
  doc(firestore(), "restrictions", email.trim().toLowerCase());

/** Kişinin e-postası: gizli alt belgeden (eski kayıtlarda profil belgesinden). */
export async function getUserEmail(uid: string): Promise<string | null> {
  const priv = await getDoc(
    doc(firestore(), "users", uid, "private", "account"),
  );
  const fromPrivate = priv.exists() ? (priv.data().email as string) : null;
  if (fromPrivate) return fromPrivate;
  const user = await getDoc(doc(firestore(), "users", uid));
  return (user.data()?.email as string | undefined) ?? null;
}

export async function getRestriction(email: string) {
  try {
    const snap = await getDoc(restrictionRef(email));
    return snap.exists() ? (snap.data() as Restriction) : null;
  } catch {
    return null;
  }
}

export function bannedQuery(university: string) {
  return query(
    collection(firestore(), "restrictions"),
    where("university", "==", university),
    where("banned", "==", true),
  );
}

type Patch = { banned?: boolean; nameLocked?: boolean; lockedName?: string };

/**
 * Moderatör / yönetici: kısıt kaydını ve profildeki görüntü alanlarını birlikte günceller.
 * Profil silinmiş olsa bile (sadece e-posta ile) kısıt yazılabilir.
 */
export async function updateRestriction(
  me: string,
  target: {
    uid: string;
    email: string;
    university: string;
    displayName: string;
  },
  patch: Patch,
  profileExists = true,
) {
  const db = firestore();
  const current = await getRestriction(target.email);
  const banned = patch.banned ?? current?.banned ?? false;
  const nameLocked = patch.nameLocked ?? current?.nameLocked ?? false;
  const lockedName =
    patch.lockedName ?? current?.lockedName ?? target.displayName;

  const batch = writeBatch(db);
  batch.set(restrictionRef(target.email), {
    uid: target.uid,
    displayName: (patch.lockedName ?? target.displayName).slice(0, 80),
    university: target.university,
    banned,
    nameLocked,
    ...(nameLocked ? { lockedName: lockedName.slice(0, 80) } : {}),
    updatedBy: me,
    updatedAt: serverTimestamp(),
  });
  if (profileExists) {
    batch.update(doc(db, "users", target.uid), {
      ...(patch.banned !== undefined ? { banned } : {}),
      ...(patch.nameLocked !== undefined ? { nameLocked } : {}),
      ...(patch.lockedName !== undefined
        ? {
            displayName: patch.lockedName,
            searchKeys: nameSearchKeys(patch.lockedName),
          }
        : {}),
    });
  }
  await batch.commit();
}

/** Profil belgesinden kısıt hedefi üretir (e-postayı gizli belgeden okur). */
export async function targetFromProfile(user: UserProfile) {
  const email = await getUserEmail(user.uid);
  if (!email) throw new Error("email-not-found");
  return {
    uid: user.uid,
    email,
    university: user.university,
    displayName: user.displayName,
  };
}
