/**
 * Üniversite e-posta doğrulama yardımcıları.
 *
 * Kural: Yalnızca `.edu.tr` ile biten adresler kabul edilir
 * (ör. ad.soyad@ogr.adu.edu.tr). Üniversite, alan adının `.edu.tr`
 * öncesindeki son parçasından çıkarılır: ogr.adu.edu.tr -> "adu".
 */

// Alan adı parçaları harf/rakamla başlayıp bitmeli (ör. "-.edu.tr" geçersiz).
const EDU_TR_PATTERN = /^[^\s@]+@([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+edu\.tr$/i;

/** Bilinen üniversitelerin görünen adları. Pilot için ADÜ yeterli, liste büyütülebilir. */
const KNOWN_UNIVERSITIES: Record<string, string> = {
  adu: "Aydın Adnan Menderes Üniversitesi",
};

export function isEduTrEmail(email: string): boolean {
  return EDU_TR_PATTERN.test(email.trim());
}

/** "ad@ogr.adu.edu.tr" -> "adu". Geçersiz adreste null döner. */
export function universityKeyFromEmail(email: string): string | null {
  const normalized = email.trim().toLowerCase();
  if (!isEduTrEmail(normalized)) return null;
  const domain = normalized.split("@")[1];
  const labels = domain.replace(/\.edu\.tr$/, "").split(".");
  return labels[labels.length - 1] || null;
}

export function universityName(key: string): string {
  return KNOWN_UNIVERSITIES[key] ?? `${key.toUpperCase()} (edu.tr)`;
}
