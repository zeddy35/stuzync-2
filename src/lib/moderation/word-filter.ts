/**
 * Katman 1: Türkçe + İngilizce küfür / hakaret / nefret söylemi filtresi.
 *
 * Bu istemci tarafı kontrol kullanıcıya anında geri bildirim içindir.
 * Aynı listenin çekirdeği firestore.rules içindeki `clean()` fonksiyonunda da var,
 * yani filtre uygulama atlatılsa bile sunucu tarafında geçerlidir.
 *
 * Yanlış pozitifleri azaltmak için:
 *  - Kelimeler kelime başından eşleştirilir ("şikayet", "sikke", "ibneyi değil ibnelik" vb. ayrımı)
 *  - Kısa ve belirsiz kökler sadece tam kelime olarak engellenir
 *  - Türkçe harfler ASCII'ye çevrilmez (ş→s yapılsaydı "şikayet" yakalanırdı)
 */

/** Kelime bu köklerden biriyle BAŞLIYORSA engellenir. */
const PREFIX_ROOTS = [
  // Türkçe
  "orospu",
  "siktir",
  "sikerim",
  "sikeyim",
  "siktiğim",
  "siktigim",
  "sikik",
  "yarak",
  "yarag",
  "amına",
  "amcık",
  "amcik",
  "pezevenk",
  "kahpe",
  "gavat",
  "ibne",
  "puşt",
  "pust",
  "şerefsiz",
  "serefsiz",
  "piç",
  "yavşak",
  "yavsak",
  "dalyarak",
  // İngilizce
  "fuck",
  "bitch",
  "cunt",
  "nigger",
  "nigga",
  "faggot",
  "retard",
];

/** Kelimenin İÇİNDE geçse bile engellenir (motherfucker, kıorospu vb.); masum kelimelerde geçmeyen kökler. */
const SUBSTRING_ROOTS = [
  "fuck",
  "nigger",
  "faggot",
  "orospu",
  "siktir",
  "pezevenk",
];

/** Sadece TAM kelime olarak engellenir (başka kelimelerin içinde/başında geçebildiği için). */
const EXACT_WORDS = [
  "amk",
  "aq",
  "amq",
  "sik",
  "sikim",
  "sikem",
  "sikiyim",
  "sikicem",
  "sikiş",
  "sikis",
  "oç",
  "oc",
  "oe",
  "o.e",
  "o.ç",
  "mk",
  "shit",
  "fag",
];

/** Boşluk/nokta ile bölünerek yazılsa bile (o.r.o.s.p.u) yakalanacak uzun kökler. */
const SPACED_ROOTS = [
  "orospu",
  "siktir",
  "pezevenk",
  "yarak",
  "amcık",
  "fuck",
  "nigger",
  "faggot",
];

const LEET: Record<string, string> = {
  "0": "o",
  "1": "i",
  "3": "e",
  "4": "a",
  "5": "s",
  "7": "t",
  "@": "a",
  $: "s",
  "!": "i",
};

/** Türkçe kurallarına uygun küçük harf + leetspeak çözme + tekrar eden harfleri teke indirme. */
export function normalizeForFilter(text: string): string {
  return text
    .toLocaleLowerCase("tr")
    .replace(/[0134578@$!]/g, (c) => LEET[c] ?? c)
    .replace(/(\p{L})\1+/gu, "$1");
}

const tokenize = (s: string) => s.split(/[^\p{L}\p{N}]+/u).filter(Boolean);

export type FilterResult = { ok: true } | { ok: false; match: string };

export function checkText(text: string): FilterResult {
  if (!text) return { ok: true };
  const normalized = normalizeForFilter(text);
  // Tekrarları teke indirdiğimiz için listeyi de aynı şekilde normalize ederek karşılaştır.
  const norm = (w: string) => normalizeForFilter(w);

  for (const token of tokenize(normalized)) {
    if (EXACT_WORDS.some((w) => token === norm(w)))
      return { ok: false, match: token };
    if (PREFIX_ROOTS.some((r) => token.startsWith(norm(r))))
      return { ok: false, match: token };
    if (SUBSTRING_ROOTS.some((r) => token.includes(norm(r))))
      return { ok: false, match: token };
  }

  // "o r o s p u", "s.i.k.t.i.r" gibi bölünmüş yazımlar
  const compact = normalized.replace(/[^\p{L}]+/gu, "");
  const hit = SPACED_ROOTS.map(norm).find((r) => compact.includes(r));
  if (hit && /[^\p{L}]/u.test(normalized)) {
    // Sadece metinde ayırıcı varsa bak; normal kelimelerde PREFIX kontrolü zaten yapıldı.
    const separated = tokenize(normalized).some((t) => t.length <= 2);
    if (separated) return { ok: false, match: hit };
  }

  return { ok: true };
}

/** Birden fazla alanı tek seferde kontrol eder (ör. duyuru başlığı + metni). */
export function checkAll(...texts: (string | undefined)[]): FilterResult {
  for (const t of texts) {
    const r = checkText(t ?? "");
    if (!r.ok) return r;
  }
  return { ok: true };
}
