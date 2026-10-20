#!/usr/bin/env node
/**
 * Teşhis: giriş yapıp gerçek uid'ini ve yetkilerini (admin, moderatör) gösterir.
 * Kullanım: node scripts/whoami.mjs
 */
import { readFileSync } from "node:fs";
import readline from "node:readline";
import { initializeApp } from "firebase/app";
import { getAuth, signInWithEmailAndPassword } from "firebase/auth";
import { doc, getDoc, getFirestore, terminate } from "firebase/firestore";

const env = Object.fromEntries(
  readFileSync(new URL("../.env.local", import.meta.url), "utf8")
    .split(/\r?\n/)
    .filter((l) => l.startsWith("NEXT_PUBLIC_FIREBASE_"))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]),
);
const app = initializeApp({
  apiKey: env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  appId: env.NEXT_PUBLIC_FIREBASE_APP_ID,
});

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

const email = await ask("E-posta: ");
const password = await ask("Şifre (görünmez): ", true);
const db = getFirestore(app);
try {
  const { user } = await signInWithEmailAndPassword(getAuth(app), email, password);
  const token = await user.getIdTokenResult(true);
  console.log("\nuid (tırnak içinde, boşluk varsa görünür):", JSON.stringify(user.uid));
  console.log("Proje:", env.NEXT_PUBLIC_FIREBASE_PROJECT_ID);
  console.log("E-posta doğrulandı:", token.claims.email_verified === true ? "✅" : "❌");
  for (const col of ["users", "admins", "moderators"]) {
    try {
      const s = await getDoc(doc(db, col, user.uid));
      console.log(`${col}/${user.uid}:`, s.exists() ? `✅ var ${JSON.stringify(s.data())}` : "❌ YOK");
    } catch (e) {
      console.log(`${col}:`, "⛔ okunamadı:", e.code ?? e.message);
    }
  }
} catch (e) {
  console.error("✗", e.code ?? e.message);
} finally {
  await terminate(db).catch(() => {});
  process.exit(0);
}
