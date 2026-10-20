import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import {
  firebaseAuth,
  firestore,
  isFirebaseConfigured,
} from "@/lib/firebase/client";

/**
 * Hafif hata takibi: tarayıcıda yakalanan hatalar clientErrors koleksiyonuna yazılır,
 * yönetici panelinde görünür. Oturum başına en fazla 5 farklı hata gönderilir (spam olmasın).
 * Kişisel içerik (mesaj/gönderi metni) gönderilmez; sadece hata mesajı, iz ve sayfa yolu.
 */
const sent = new Set<string>();
const MAX_PER_SESSION = 5;

export function logClientError(err: unknown) {
  try {
    if (!isFirebaseConfigured()) return;
    const user = firebaseAuth().currentUser;
    if (!user) return;
    const e = err instanceof Error ? err : new Error(String(err));
    const message = (e.message || "Bilinmeyen hata").slice(0, 500);
    if (sent.has(message) || sent.size >= MAX_PER_SESSION) return;
    // Ağ kopması ve izin hataları ürün hatası değil; gürültü yapmasın
    if (
      /network|offline|permission-denied|Failed to fetch|ResizeObserver/i.test(
        message,
      )
    )
      return;
    sent.add(message);
    void addDoc(collection(firestore(), "clientErrors"), {
      uid: user.uid,
      message,
      stack: (e.stack ?? "").slice(0, 3000),
      path: window.location.pathname.slice(0, 300),
      ua: navigator.userAgent.slice(0, 300),
      createdAt: serverTimestamp(),
    }).catch(() => {});
  } catch {
    // Hata kaydı asla uygulamayı bozmamalı
  }
}

/** Yakalanmamış hataları dinler. Bir kez çağrılır. */
export function installErrorReporter() {
  if (typeof window === "undefined") return () => {};
  const onError = (e: ErrorEvent) => logClientError(e.error ?? e.message);
  const onRejection = (e: PromiseRejectionEvent) => logClientError(e.reason);
  window.addEventListener("error", onError);
  window.addEventListener("unhandledrejection", onRejection);
  return () => {
    window.removeEventListener("error", onError);
    window.removeEventListener("unhandledrejection", onRejection);
  };
}
