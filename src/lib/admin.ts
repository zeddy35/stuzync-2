import {
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from "firebase/firestore";
import { firestore } from "@/lib/firebase/client";
import type { UserProfile } from "@/lib/types";

/** Yönetici mi? admins/{uid} sadece Firebase Console'dan eklenir. */
export async function isAdmin(uid: string): Promise<boolean> {
  try {
    return (await getDoc(doc(firestore(), "admins", uid))).exists();
  } catch {
    return false;
  }
}

export interface AdminStats {
  users: number | null;
  consent: number | null;
  groups: number | null;
  posts: number | null;
  postsWeek: number | null;
  openReports: number | null;
  moderators: number | null;
}

/**
 * Sayımlar sunucuda yapılır (belgeler indirilmez, ucuz ve hızlı).
 * Her sayı bağımsızdır: biri başarısız olursa (ör. indeks henüz oluşuyor) diğerleri yine gelir.
 */
export async function loadStats(
  university: string,
): Promise<{ stats: AdminStats; errors: unknown[] }> {
  const db = firestore();
  const weekAgo = Timestamp.fromMillis(Date.now() - 7 * 86_400_000);
  const errors: unknown[] = [];
  const count = async (
    name: string,
    q: Parameters<typeof getCountFromServer>[0],
  ) => {
    try {
      return (await getCountFromServer(q)).data().count;
    } catch (err) {
      console.error(`[admin] ${name} sayılamadı:`, err);
      errors.push(err);
      return null;
    }
  };
  const uni = where("university", "==", university);
  const [users, consent, groups, posts, postsWeek, openReports, moderators] =
    await Promise.all([
      count("users", query(collection(db, "users"), uni)),
      count(
        "consent",
        query(
          collection(db, "users"),
          uni,
          where("researchConsent", "==", true),
        ),
      ),
      count("groups", query(collection(db, "groups"), uni)),
      count("posts", query(collection(db, "posts"), uni)),
      count(
        "postsWeek",
        query(collection(db, "posts"), uni, where("createdAt", ">=", weekAgo)),
      ),
      count(
        "openReports",
        query(collection(db, "reports"), uni, where("status", "==", "open")),
      ),
      count("moderators", query(collection(db, "moderators"), uni)),
    ]);
  return {
    stats: {
      users,
      consent,
      groups,
      posts,
      postsWeek,
      openReports,
      moderators,
    },
    errors,
  };
}

export interface DayActivity {
  /** YYYY-MM-DD */
  day: string;
  sessions: number;
  actions: number;
  people: number;
}

/**
 * Son N günün araştırma olayları (sadece onay verenler). Günlük oturum, etkileşim
 * ve tekil kişi sayısı. İçerik yok, sadece tür ve zaman.
 * Maliyet: tüm olaylar yerine sadece oturum açılışları okunur; etkileşimler günlük
 * sayım (count) sorgusuyla bulunur.
 */
export async function loadActivity(days = 14): Promise<DayActivity[]> {
  const since = new Date();
  since.setHours(0, 0, 0, 0);
  since.setDate(since.getDate() - (days - 1));
  const events = collection(firestore(), "events");
  const dayStarts = Array.from({ length: days + 1 }, (_, i) => {
    const d = new Date(since);
    d.setDate(since.getDate() + i);
    return d;
  });
  const [snap, totals] = await Promise.all([
    getDocs(
      query(
        events,
        where("type", "==", "session_start"),
        where("createdAt", ">=", Timestamp.fromDate(since)),
        orderBy("createdAt", "asc"),
        limit(5_000),
      ),
    ),
    Promise.all(
      dayStarts
        .slice(0, days)
        .map((d, i) =>
          getCountFromServer(
            query(
              events,
              where("createdAt", ">=", Timestamp.fromDate(d)),
              where("createdAt", "<", Timestamp.fromDate(dayStarts[i + 1])),
            ),
          ).then((c) => c.data().count),
        ),
    ),
  ]);
  const key = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const map = new Map<
    string,
    { sessions: number; actions: number; people: Set<string> }
  >();
  dayStarts
    .slice(0, days)
    .forEach((d, i) =>
      map.set(key(d), { sessions: 0, actions: totals[i], people: new Set() }),
    );
  for (const e of snap.docs) {
    const data = e.data() as { uid: string; createdAt?: Timestamp };
    if (!data.createdAt) continue;
    const bucket = map.get(key(data.createdAt.toDate()));
    if (!bucket) continue;
    bucket.people.add(data.uid);
    bucket.sessions++;
  }
  // Toplam olaylardan oturum açılışları çıkınca etkileşim kalır
  for (const b of map.values()) b.actions = Math.max(0, b.actions - b.sessions);
  return [...map].map(([day, b]) => ({
    day,
    sessions: b.sessions,
    actions: b.actions,
    people: b.people.size,
  }));
}

export function recentUsersQuery(university: string) {
  return query(
    collection(firestore(), "users"),
    where("university", "==", university),
    orderBy("createdAt", "desc"),
    limit(500),
  );
}

export function moderatorsQuery(university: string) {
  return query(
    collection(firestore(), "moderators"),
    where("university", "==", university),
  );
}

export async function setModerator(
  target: UserProfile,
  adminUid: string,
  on: boolean,
) {
  const ref = doc(firestore(), "moderators", target.uid);
  if (on)
    await setDoc(ref, {
      university: target.university,
      grantedBy: adminUid,
      createdAt: serverTimestamp(),
    });
  else await deleteDoc(ref);
}

export async function setOfficial(uid: string, official: boolean) {
  await updateDoc(doc(firestore(), "users", uid), { official });
}

/** Yönetici: kısıtlama (restrictions/{e-posta} + profil görüntüsü). */
export async function setUserBanned(
  adminUid: string,
  user: UserProfile,
  banned: boolean,
) {
  const { targetFromProfile, updateRestriction } =
    await import("@/lib/moderation/restrictions");
  await updateRestriction(adminUid, await targetFromProfile(user), { banned });
}

export async function setPinned(postId: string, pinned: boolean) {
  await updateDoc(doc(firestore(), "posts", postId), { pinned });
}

export interface ClientError {
  id: string;
  uid: string;
  message: string;
  stack: string;
  path: string;
  ua: string;
  createdAt?: Timestamp;
}

export const clientErrorsQuery = () =>
  query(
    collection(firestore(), "clientErrors"),
    orderBy("createdAt", "desc"),
    limit(20),
  );

export async function deleteClientError(id: string) {
  await deleteDoc(doc(firestore(), "clientErrors", id));
}
