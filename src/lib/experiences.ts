import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  limit,
  orderBy,
  query,
  setDoc,
  where,
  type DocumentData,
  type QueryDocumentSnapshot,
} from "firebase/firestore";
import { firestore } from "@/lib/firebase/client";
import type { Experience, UserProfile } from "@/lib/types";

export const EXP_MAX = 10;
export const HEADLINE_MAX = 100;

export function toExperience(
  s: QueryDocumentSnapshot<DocumentData>,
): Experience {
  return { id: s.id, ...(s.data() as Omit<Experience, "id">) };
}

/** Devam edenler en üstte, sonra başlangıca göre en yeni. */
export function sortExperiences(list: Experience[]): Experience[] {
  return [...list].sort((a, b) => {
    if ((a.end === null) !== (b.end === null)) return a.end === null ? -1 : 1;
    return b.start.localeCompare(a.start);
  });
}

export const experiencesRef = (uid: string) =>
  collection(firestore(), "users", uid, "experiences");

export async function saveExperience(
  uid: string,
  e: Omit<Experience, "id">,
  id?: string,
) {
  const data = {
    org: e.org.trim(),
    role: e.role.trim(),
    start: e.start,
    end: e.end,
  };
  if (id) await setDoc(doc(experiencesRef(uid), id), data);
  else await addDoc(experiencesRef(uid), data);
}

export async function deleteExperience(uid: string, id: string) {
  await deleteDoc(doc(experiencesRef(uid), id));
}

/** Bir kişinin akıştaki son gönderileri (profil sayfası). */
export function userPostsQuery(viewer: UserProfile, authorId: string) {
  return query(
    collection(firestore(), "posts"),
    where("university", "==", viewer.university),
    where("authorId", "==", authorId),
    where("hidden", "==", false),
    orderBy("createdAt", "desc"),
    limit(20),
  );
}

/** "2025-09" -> "Eyl 2025" */
export function formatMonth(v: string, locale: string) {
  const [y, m] = v.split("-").map(Number);
  return new Intl.DateTimeFormat(locale, {
    month: "short",
    year: "numeric",
  }).format(new Date(y, m - 1, 1));
}

/** Süre: "1 yıl 3 ay" / "1 yr 3 mos" */
export function duration(start: string, end: string | null, locale: string) {
  const [sy, sm] = start.split("-").map(Number);
  const now = new Date();
  const [ey, em] = end
    ? end.split("-").map(Number)
    : [now.getFullYear(), now.getMonth() + 1];
  const months = Math.max(1, (ey - sy) * 12 + (em - sm) + 1);
  const y = Math.floor(months / 12);
  const mo = months % 12;
  const tr = locale.startsWith("tr");
  const parts = [];
  if (y) parts.push(tr ? `${y} yıl` : `${y} yr${y > 1 ? "s" : ""}`);
  if (mo) parts.push(tr ? `${mo} ay` : `${mo} mo${mo > 1 ? "s" : ""}`);
  return parts.join(" ");
}
