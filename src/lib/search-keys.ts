import {
  collection,
  getDocs,
  limit,
  query,
  where,
} from "firebase/firestore";
import { firestore } from "@/lib/firebase/client";
import type { UserProfile } from "@/lib/types";

/** Türkçe duyarlı, aksan ve büyük/küçük harf bağımsız biçim. */
export const normalizeName = (s: string | undefined) =>
  (s ?? "")
    .toLocaleLowerCase("tr")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/ı/g, "i");

const MAX_PREFIX = 15;

/**
 * Kişi araması için ad önekleri: "Z. Erden Dereli" -> z, e, er, erd, ..., d, de, der, ...
 * users/{uid}.searchKeys alanına yazılır; arama ve @etiketleme bunu array-contains ile sorgular.
 * Böylece kampüsün tüm kullanıcılarını tarayıcıya indirmeye gerek kalmaz.
 */
export function nameSearchKeys(name: string): string[] {
  const keys = new Set<string>();
  for (const word of normalizeName(name).split(/[^\p{L}\p{N}]+/u)) {
    for (let i = 1; i <= Math.min(word.length, MAX_PREFIX); i++)
      keys.add(word.slice(0, i));
  }
  return [...keys].slice(0, 80);
}

/** Sorgu metninden sunucuda aranacak tek anahtar: en uzun kelimenin öneki. */
export function searchKeyFor(term: string): string | null {
  const words = normalizeName(term)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
  if (!words.length) return null;
  const longest = words.reduce((a, b) => (b.length > a.length ? b : a));
  return longest.slice(0, MAX_PREFIX);
}

/** Aynı üniversitede adı verilen anahtarla başlayan kelimesi olan kişiler. */
export async function searchUsers(
  university: string,
  term: string,
  max = 20,
): Promise<UserProfile[]> {
  const key = searchKeyFor(term);
  if (!key) return [];
  const s = await getDocs(
    query(
      collection(firestore(), "users"),
      where("university", "==", university),
      where("searchKeys", "array-contains", key),
      limit(max),
    ),
  );
  return s.docs.map((d) => d.data() as UserProfile);
}
