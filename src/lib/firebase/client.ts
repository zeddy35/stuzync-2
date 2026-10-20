import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { connectAuthEmulator, getAuth, type Auth } from "firebase/auth";
import {
  connectFirestoreEmulator,
  getFirestore,
  type Firestore,
} from "firebase/firestore";
import {
  connectStorageEmulator,
  getStorage,
  type FirebaseStorage,
} from "firebase/storage";

/**
 * Demo modu (`npm run dev:demo`): uygulama bilgisayardaki Firebase emülatörlerine bağlanır.
 * Gerçek projeye ve canlı veriye hiçbir şekilde dokunmaz.
 */
const USE_EMULATORS = process.env.NEXT_PUBLIC_USE_EMULATORS === "1";

/**
 * Firebase istemci yapılandırması. Değerler .env.local dosyasından gelir.
 * Bu anahtarlar tarayıcıda görünür olmak üzere tasarlanmıştır; asıl güvenlik
 * firestore.rules ve storage.rules dosyalarındaki kurallarla sağlanır.
 */
const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};
if (USE_EMULATORS) {
  // "demo-" önekli proje kimliği: Firebase bunu asla gerçek projeye yönlendirmez.
  Object.assign(firebaseConfig, {
    apiKey: firebaseConfig.apiKey || "demo-key",
    projectId: "demo-stuzync",
    authDomain: "demo-stuzync.firebaseapp.com",
    storageBucket: "demo-stuzync.appspot.com",
  });
}

export function isFirebaseConfigured(): boolean {
  return Boolean(firebaseConfig.apiKey && firebaseConfig.projectId);
}

/**
 * Tembel başlatma: Firebase yalnızca tarayıcıda ve ilk ihtiyaç anında
 * başlatılır. Böylece `next build` sırasında ortam değişkenleri olmasa da
 * derleme bozulmaz.
 */
function app(): FirebaseApp {
  if (!isFirebaseConfigured()) {
    throw new Error(
      "Firebase yapılandırması eksik. .env.example dosyasını .env.local olarak kopyalayıp doldurun.",
    );
  }
  if (getApps().length) return getApp();
  const a = initializeApp(firebaseConfig);
  startAppCheck(a);
  return a;
}

/**
 * App Check: Firebase'e sadece gerçek StuZync sitesinden gelen istekleri kabul ettirir
 * (bot / betik saldırılarına karşı). NEXT_PUBLIC_RECAPTCHA_SITE_KEY tanımlıysa açılır.
 * Kurulum: docs/CANLIYA_ALMA.md > App Check.
 */
function startAppCheck(a: FirebaseApp) {
  const key = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY;
  if (!key || USE_EMULATORS || typeof window === "undefined") return;
  void import("firebase/app-check").then(
    ({ initializeAppCheck, ReCaptchaEnterpriseProvider }) =>
      initializeAppCheck(a, {
        provider: new ReCaptchaEnterpriseProvider(key),
        isTokenAutoRefreshEnabled: true,
      }),
  );
}

let connected = false;
function connectEmulators(a: FirebaseApp) {
  if (!USE_EMULATORS || connected) return;
  connected = true;
  connectAuthEmulator(getAuth(a), "http://127.0.0.1:9099", {
    disableWarnings: true,
  });
  connectFirestoreEmulator(getFirestore(a), "127.0.0.1", 8080);
  connectStorageEmulator(getStorage(a), "127.0.0.1", 9199);
}

function ready(): FirebaseApp {
  const a = app();
  connectEmulators(a);
  return a;
}

export const firebaseAuth = (): Auth => getAuth(ready());
export const firestore = (): Firestore => getFirestore(ready());
export const storage = (): FirebaseStorage => getStorage(ready());
