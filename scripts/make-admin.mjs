#!/usr/bin/env node
/**
 * Kurucu kurulumu (tek seferlik): seni yönetici + moderatör yapar, rozet verir,
 * hoş geldin ve kurallar gönderilerini sabitler.
 *
 * Nasıl güvenli çalışır:
 *  1) firestore.rules'a GEÇİCİ bir izin eklenir: sadece girdiğin e-posta (doğrulanmış)
 *     kendi admins/{uid} belgesini oluşturabilir. Kurallar yüklenir.
 *  2) Belge oluşturulur, diğer işlemler yapılır.
 *  3) Geçici izin kaldırılır ve kurallar tekrar yüklenir (ne olursa olsun).
 *
 * Kullanım: node scripts/make-admin.mjs
 */
import { readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import readline from "node:readline";
import { initializeApp } from "firebase/app";
import { getAuth, signInWithEmailAndPassword } from "firebase/auth";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
  terminate,
  updateDoc,
  where,
} from "firebase/firestore";

const RULES = new URL("../firestore.rules", import.meta.url);
const PROJECT = "stuzync-2";
const MARK = "// GEÇİCİ-KURUCU-İZNİ";
const ORIGINAL_LINE = "      allow write: if false;\n    }\n\n    // ---------- users";

const env = Object.fromEntries(
  readFileSync(new URL("../.env.local", import.meta.url), "utf8")
    .split(/\r?\n/)
    .filter((l) => l.startsWith("NEXT_PUBLIC_FIREBASE_"))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]),
);

function ask(q, hidden = false) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (hidden) rl._writeToOutput = (s) => rl.output.write(s.includes(q) ? s : s.length > 2 ? "" : "*");
    rl.question(q, (a) => {
      rl.close();
      if (hidden) process.stdout.write("\n");
      resolve(a.trim());
    });
  });
}

function deployRules(label) {
  console.log(`\n⏳ Kurallar yükleniyor (${label})...`);
  const r = spawnSync("npx", ["firebase-tools", "deploy", "--only", "firestore:rules", "--project", PROJECT], {
    stdio: "inherit",
    shell: true,
  });
  if (r.status !== 0) throw new Error("Kural yüklemesi başarısız.");
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function retry(fn, label) {
  for (let i = 1; i <= 12; i++) {
    try {
      return await fn();
    } catch (e) {
      if (i === 12) throw e;
      console.log(`  …kurallar yayılıyor, tekrar deneniyor (${i}/12) [${label}]`);
      await sleep(5000);
    }
  }
}

const email = (await ask("E-posta: ")).toLowerCase();
const password = await ask("Şifre (görünmez): ", true);
if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.edu\.tr$/.test(email)) {
  console.error("✗ Geçersiz e-posta.");
  process.exit(1);
}

const app = initializeApp({
  apiKey: env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: env.NEXT_PUBLIC_FIREBASE_APP_ID,
});
const db = getFirestore(app);
const original = readFileSync(RULES, "utf8").replace(/\r\n/g, "\n");
let patched = false;
let code = 0;

try {
  // Önce giriş: şifre yanlışsa kurallara hiç dokunma
  const { user } = await signInWithEmailAndPassword(getAuth(app), email, password);
  if (!user.emailVerified) throw new Error("E-posta doğrulanmamış.");
  console.log("✓ Giriş yapıldı:", user.uid);

  const already = await getDoc(doc(db, "admins", user.uid));
  if (!already.exists()) {
    if (!original.includes(ORIGINAL_LINE)) throw new Error("firestore.rules beklenen yapıda değil.");
    const bootstrap = `      ${MARK} (make-admin.mjs ekledi, otomatik kaldırılır)
      allow create: if request.auth != null
        && request.auth.uid == uid
        && request.auth.token.email_verified == true
        && request.auth.token.email == '${email}'
        && request.resource.data.keys().hasOnly(['role', 'createdAt']);
      allow update, delete: if false;
    }

    // ---------- users`;
    writeFileSync(RULES, original.replace(ORIGINAL_LINE, bootstrap));
    patched = true;
    deployRules("geçici izin");

    await retry(
      () => setDoc(doc(db, "admins", user.uid), { role: "kurucu", createdAt: serverTimestamp() }),
      "admin",
    );
  }
  console.log("✓ Yönetici belgesi hazır: admins/" + user.uid);

  const profile = (await getDoc(doc(db, "users", user.uid))).data();

  await retry(() => updateDoc(doc(db, "users", user.uid), { official: true }), "rozet");
  console.log("✓ StuZync ekibi rozeti verildi");

  const mod = await getDoc(doc(db, "moderators", user.uid));
  if (!mod.exists()) {
    await retry(
      () =>
        setDoc(doc(db, "moderators", user.uid), {
          university: profile.university,
          grantedBy: user.uid,
          createdAt: serverTimestamp(),
        }),
      "moderatör",
    );
  }
  console.log("✓ Moderatör yapıldı");

  const posts = await getDocs(
    query(
      collection(db, "posts"),
      where("university", "==", profile.university),
      where("authorId", "==", user.uid),
      limit(50),
    ),
  );
  for (const p of posts.docs) {
    const t = String(p.get("text") ?? "");
    if ((t.startsWith("StuZync'e hoş geldin") || t.startsWith("Kısa topluluk kuralları")) && !p.get("pinned")) {
      await retry(() => updateDoc(p.ref, { pinned: true }), "sabitleme");
      console.log("📌 Sabitlendi:", t.split("\n")[0]);
    }
  }
  console.log("\n🎉 Kurulum tamam!");
} catch (e) {
  code = 1;
  const c = e?.code ?? "";
  console.error("✗", c.includes("invalid-credential") ? "E-posta ya da şifre hatalı." : (e?.message ?? e));
} finally {
  if (patched) {
    writeFileSync(RULES, original);
    try {
      deployRules("geçici izin kaldırılıyor");
      console.log("✓ Kurallar eski haline döndü");
    } catch {
      console.error("⚠ Kurallar geri yüklenemedi. Şunu çalıştır: npx firebase-tools deploy --only firestore:rules --project stuzync-2");
    }
  }
  await terminate(db).catch(() => {});
  console.log(code === 0 ? "\nUygulamadan çıkış yapıp tekrar gir." : "");
  process.exit(code);
}
