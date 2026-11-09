#!/usr/bin/env node
/**
 * Yük testi (TÜBİTAK sonuç raporundaki "yük testleri" adımı için).
 * Firebase emülatörlerine karşı çalışır; gerçek projeye ve faturaya dokunmaz.
 *
 * Çalıştırma (Java 11+ gerekir):
 *   npm run test:load
 *   # veya ayarlarla:
 *   $env:LOAD_USERS=50; $env:LOAD_MESSAGES=20; npm run test:load
 *
 * Senaryo: N doğrulanmış öğrenci aynı ders grubuna katılır, her biri M mesaj
 * gönderir, akışa gönderi atar ve bir gönderiyi beğenir. Her işlem güvenlik
 * kurallarından geçer. Sonunda gecikme (p50/p95/max) ve hata oranı raporlanır.
 */
import { initializeApp as initAdmin } from "firebase-admin/app";
import { getAuth as getAdminAuth } from "firebase-admin/auth";
import { getFirestore as getAdminDb, FieldValue } from "firebase-admin/firestore";
import { initializeApp, deleteApp } from "firebase/app";
import { connectAuthEmulator, getAuth, signInWithCustomToken } from "firebase/auth";
import {
  addDoc,
  arrayUnion,
  collection,
  connectFirestoreEmulator,
  doc,
  getFirestore,
  increment,
  serverTimestamp,
  setDoc,
  terminate,
  updateDoc,
  writeBatch,
} from "firebase/firestore";

const PROJECT = process.env.GCLOUD_PROJECT || "demo-stuzync";
const USERS = Number(process.env.LOAD_USERS || 30);
const MESSAGES = Number(process.env.LOAD_MESSAGES || 10);

if (!process.env.FIRESTORE_EMULATOR_HOST || !process.env.FIREBASE_AUTH_EMULATOR_HOST) {
  console.error("Bu betik sadece emülatörle çalışır. 'npm run test:load' kullan.");
  process.exit(1);
}

initAdmin({ projectId: PROJECT });
const adminAuth = getAdminAuth();
const adminDb = getAdminDb();

const timings = new Map(); // işlem -> ms listesi
let errors = 0;
async function timed(op, fn) {
  const t0 = performance.now();
  try {
    await fn();
    const list = timings.get(op) ?? [];
    list.push(performance.now() - t0);
    timings.set(op, list);
  } catch (err) {
    errors++;
    if (errors <= 5) console.error(`[${op}]`, err.code ?? err.message);
  }
}

const pct = (arr, p) => {
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))] ?? 0;
};

console.log(`Yük testi: ${USERS} kullanıcı, kullanıcı başına ${MESSAGES} mesaj`);

// 1) Hazırlık: kullanıcılar, profiller ve ders grubu (yönetici yetkisiyle)
const uids = [];
for (let i = 0; i < USERS; i++) {
  const uid = `load-${i}`;
  await adminAuth
    .createUser({ uid, email: `ogrenci${i}@ogr.adu.edu.tr`, emailVerified: true, password: "test-1234" })
    .catch(() => undefined);
  await adminDb.doc(`users/${uid}`).set({
    uid,
    displayName: `Öğrenci ${i}`,
    university: "adu",
    researchConsent: i % 2 === 0,
    createdAt: FieldValue.serverTimestamp(),
  });
  await adminDb.doc(`users/${uid}/private/account`).set({ email: `ogrenci${i}@ogr.adu.edu.tr` });
  uids.push(uid);
}
await adminDb.doc("groups/load-group").set({
  name: "Yük Testi Ders Grubu",
  type: "class",
  university: "adu",
  ownerId: uids[0],
  memberCount: 1,
  createdAt: FieldValue.serverTimestamp(),
});
await adminDb.doc(`groups/load-group/members/${uids[0]}`).set({
  uid: uids[0],
  university: "adu",
  joinedAt: FieldValue.serverTimestamp(),
});

// 2) Her kullanıcı için ayrı istemci (gerçek tarayıcı oturumu gibi)
async function client(uid, index) {
  const app = initializeApp({ apiKey: "demo", projectId: PROJECT }, `u${index}`);
  const auth = getAuth(app);
  connectAuthEmulator(auth, `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}`, { disableWarnings: true });
  const db = getFirestore(app);
  const [host, port] = process.env.FIRESTORE_EMULATOR_HOST.split(":");
  connectFirestoreEmulator(db, host, Number(port));
  await signInWithCustomToken(auth, await adminAuth.createCustomToken(uid));
  return { app, db };
}

const started = performance.now();
const clients = await Promise.all(uids.map((uid, i) => client(uid, i)));

await Promise.all(
  clients.map(async ({ db }, i) => {
    const uid = uids[i];
    const profile = { displayName: `Öğrenci ${i}` };
    if (i > 0) {
      // Üyelik belgesi + sayaç tek işlemde (gerçek uygulamadaki gibi)
      await timed("gruba_katil", () => {
        const batch = writeBatch(db);
        batch.set(doc(db, `groups/load-group/members/${uid}`), {
          uid,
          university: "adu",
          joinedAt: serverTimestamp(),
        });
        batch.update(doc(db, "groups/load-group"), {
          memberCount: increment(1),
          lastMemberId: uid,
        });
        return batch.commit();
      });
    }
    for (let m = 0; m < MESSAGES; m++) {
      await timed("mesaj_gonder", () =>
        addDoc(collection(db, "groups/load-group/messages"), {
          text: `Mesaj ${m} (${uid})`,
          authorId: uid,
          authorName: profile.displayName,
          createdAt: serverTimestamp(),
        }),
      );
    }
    const postRef = doc(collection(db, "posts"));
    await timed("gonderi_paylas", () =>
      setDoc(postRef, {
        authorId: uid,
        authorName: profile.displayName,
        university: "adu",
        text: `Yük testi gönderisi ${i}`,
        likedBy: [],
        commentCount: 0,
        createdAt: serverTimestamp(),
      }),
    );
    if (i % 2 === 0) {
      await timed("arastirma_olayi", () =>
        addDoc(collection(db, "events"), { uid, type: "message_sent", groupId: "load-group", createdAt: serverTimestamp() }),
      );
    }
  }),
);

// Beğeniler: herkes bir önceki kullanıcının gönderisini beğenir
const posts = (await adminDb.collection("posts").where("university", "==", "adu").get()).docs;
await Promise.all(
  clients.map(({ db }, i) => {
    const target = posts[(i + 1) % posts.length];
    return timed("begeni", () => updateDoc(doc(db, "posts", target.id), { likedBy: arrayUnion(uids[i]) }));
  }),
);

const totalSec = (performance.now() - started) / 1000;
const totalOps = [...timings.values()].reduce((a, l) => a + l.length, 0);

console.log("\nİşlem              adet    p50 ms   p95 ms   max ms");
for (const [op, list] of timings) {
  console.log(
    `${op.padEnd(18)} ${String(list.length).padStart(5)} ${pct(list, 50).toFixed(0).padStart(8)} ${pct(list, 95)
      .toFixed(0)
      .padStart(8)} ${Math.max(...list).toFixed(0).padStart(8)}`,
  );
}
console.log(`\nToplam: ${totalOps} başarılı işlem, ${errors} hata, ${totalSec.toFixed(1)} sn`);
console.log(`Verim: ${(totalOps / totalSec).toFixed(1)} işlem/sn, hata oranı %${((errors / (totalOps + errors)) * 100).toFixed(2)}`);

await Promise.all(clients.map(async ({ app, db }) => (await terminate(db), deleteApp(app))));
process.exit(errors > 0 ? 1 : 0);
