#!/usr/bin/env node
/**
 * StuZync v2.1 veri geçişi. Yeni kuralları yüklemeden ÖNCE bir kez çalıştırılır.
 *
 * 1) users/{uid}.email          -> users/{uid}/private/account { email }, profildeki alan silinir
 * 2) users/{uid}.searchKeys     -> addan üretilir (kişi araması ve @etiketleme için)
 * 3) users/{uid}.banned / nameLocked -> restrictions/{e-posta} (asıl kısıt kaydı)
 * 4) groups/{id}.memberIds      -> groups/{id}/members/{uid} + memberCount, dizi silinir
 *
 * Tekrar çalıştırmak güvenlidir (var olan kayıtların üzerine yazmaz).
 *
 * Kullanım (PowerShell):
 *   $env:GOOGLE_APPLICATION_CREDENTIALS="C:\yol\servis-hesabi.json"
 *   node scripts/migrate-v2-1.mjs --dry     # sadece ne yapılacağını yazar
 *   node scripts/migrate-v2-1.mjs           # uygular
 */
import { initializeApp, applicationDefault } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { FieldValue, getFirestore } from "firebase-admin/firestore";

const DRY = process.argv.includes("--dry");
initializeApp({ credential: applicationDefault() });
const db = getFirestore();
const auth = getAuth();
const writer = DRY ? null : db.bulkWriter();
const stats = { private: 0, searchKeys: 0, restrictions: 0, groups: 0, members: 0 };

const set = (ref, data, opts) => (DRY ? null : writer.set(ref, data, opts ?? {}));
const update = (ref, data) => (DRY ? null : writer.update(ref, data));

/** src/lib/search-keys.ts ile aynı mantık */
const normalizeName = (s) =>
  (s ?? "")
    .toLocaleLowerCase("tr")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ı/g, "i");
function nameSearchKeys(name) {
  const keys = new Set();
  for (const word of normalizeName(name).split(/[^\p{L}\p{N}]+/u))
    for (let i = 1; i <= Math.min(word.length, 15); i++) keys.add(word.slice(0, i));
  return [...keys].slice(0, 80);
}

async function emailOf(uid, fromProfile) {
  if (fromProfile) return fromProfile.toLowerCase();
  const priv = await db.doc(`users/${uid}/private/account`).get();
  if (priv.exists) return priv.get("email");
  const u = await auth.getUser(uid).catch(() => null);
  return u?.email?.toLowerCase() ?? null;
}

// ---------- Kullanıcılar ----------
const users = await db.collection("users").get();
for (const u of users.docs) {
  const d = u.data();
  const email = await emailOf(u.id, d.email);

  if (d.email) {
    const privRef = db.doc(`users/${u.id}/private/account`);
    if (!(await privRef.get()).exists) {
      set(privRef, { email: d.email.toLowerCase() });
      stats.private++;
    }
    update(u.ref, { email: FieldValue.delete() });
  }

  if (!Array.isArray(d.searchKeys) && d.displayName) {
    update(u.ref, { searchKeys: nameSearchKeys(d.displayName) });
    stats.searchKeys++;
  }

  if ((d.banned || d.nameLocked) && email) {
    const rRef = db.doc(`restrictions/${email}`);
    if (!(await rRef.get()).exists) {
      set(rRef, {
        uid: u.id,
        displayName: d.displayName ?? "",
        university: d.university,
        banned: !!d.banned,
        nameLocked: !!d.nameLocked,
        ...(d.nameLocked ? { lockedName: d.displayName } : {}),
        updatedBy: "migration",
        updatedAt: FieldValue.serverTimestamp(),
      });
      stats.restrictions++;
    }
  }
}

// ---------- Gruplar ----------
const groups = await db.collection("groups").get();
for (const g of groups.docs) {
  const d = g.data();
  if (!Array.isArray(d.memberIds)) continue;
  const ids = [...new Set(d.memberIds)];
  for (const uid of ids) {
    set(g.ref.collection("members").doc(uid), {
      uid,
      university: d.university,
      joinedAt: d.createdAt ?? FieldValue.serverTimestamp(),
    });
    stats.members++;
  }
  update(g.ref, {
    memberCount: ids.length,
    memberIds: FieldValue.delete(),
    // Üye olmayan yöneticiler düşer
    adminIds: (d.adminIds ?? []).filter((a) => ids.includes(a)),
  });
  stats.groups++;
}

if (writer) await writer.close();
console.log(DRY ? "Deneme (hiçbir şey yazılmadı):" : "Tamamlandı:", stats);
