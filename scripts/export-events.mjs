#!/usr/bin/env node
/**
 * TÜBİTAK pilot çalışması: araştırma olaylarını anonim CSV olarak dışa aktarır.
 *
 * Kullanım (PowerShell):
 *   $env:GOOGLE_APPLICATION_CREDENTIALS="C:\yol\servis-hesabi.json"
 *   $env:EXPORT_SALT="uzun-rastgele-gizli-bir-metin"
 *   node scripts/export-events.mjs
 *
 * Çıktılar (exports/ klasörü, GitHub'a gönderilmez):
 *   events.csv        Her olay: katılımcı takma adı, olay türü, grup takma adı, zaman
 *   participants.csv  Katılımcı başına olay türü sayıları
 *   weekly.csv        Haftalık toplamlar (olay türüne göre)
 *
 * Gizlilik:
 *   - Kullanıcı ve grup kimlikleri HMAC-SHA256 ile takma ada çevrilir (EXPORT_SALT olmadan geri çözülemez).
 *   - Onayını geri çekmiş kullanıcıların tüm olayları analizden çıkarılır.
 *   - İsim, e-posta, mesaj veya gönderi içeriği hiçbir dosyaya yazılmaz.
 */
import { createHmac } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { initializeApp, applicationDefault } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

const SALT = process.env.EXPORT_SALT;
if (!SALT || SALT.length < 16) {
  console.error("EXPORT_SALT ortam değişkeni en az 16 karakter olmalı.");
  process.exit(1);
}

initializeApp({ credential: applicationDefault() });
const db = getFirestore();

const pseudo = (prefix, id) =>
  id ? `${prefix}_${createHmac("sha256", SALT).update(id).digest("hex").slice(0, 10)}` : "";

const csvCell = (v) => {
  const s = String(v ?? "");
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const toCsv = (rows) => rows.map((r) => r.map(csvCell).join(",")).join("\n") + "\n";

/** ISO hafta anahtarı, ör. 2027-W03 */
function isoWeek(d) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((t - yearStart) / 86400000 + 1) / 7);
  return `${t.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

const consented = new Set(
  (await db.collection("users").where("researchConsent", "==", true).get()).docs.map((d) => d.id),
);

const snap = await db.collection("events").orderBy("createdAt", "asc").get();
const events = [];
let excluded = 0;
for (const d of snap.docs) {
  const e = d.data();
  if (!consented.has(e.uid)) {
    excluded++;
    continue;
  }
  const at = e.createdAt.toDate();
  events.push({
    participant: pseudo("p", e.uid),
    type: e.type,
    group: pseudo("g", e.groupId),
    at,
  });
}

const types = [...new Set(events.map((e) => e.type))].sort();

// events.csv
const eventRows = [["participant", "type", "group", "timestamp_utc", "date", "iso_week"]];
for (const e of events) {
  eventRows.push([e.participant, e.type, e.group, e.at.toISOString(), e.at.toISOString().slice(0, 10), isoWeek(e.at)]);
}

// participants.csv
const perParticipant = new Map();
for (const e of events) {
  const row = perParticipant.get(e.participant) ?? Object.fromEntries(types.map((t) => [t, 0]));
  row[e.type]++;
  perParticipant.set(e.participant, row);
}
const participantRows = [["participant", ...types, "total"]];
for (const [p, counts] of perParticipant) {
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  participantRows.push([p, ...types.map((t) => counts[t]), total]);
}

// weekly.csv
const perWeek = new Map();
for (const e of events) {
  const w = isoWeek(e.at);
  const row = perWeek.get(w) ?? { participants: new Set(), ...Object.fromEntries(types.map((t) => [t, 0])) };
  row[e.type]++;
  row.participants.add(e.participant);
  perWeek.set(w, row);
}
const weeklyRows = [["iso_week", "active_participants", ...types]];
for (const [w, row] of [...perWeek].sort()) {
  weeklyRows.push([w, row.participants.size, ...types.map((t) => row[t])]);
}

mkdirSync("exports", { recursive: true });
writeFileSync("exports/events.csv", toCsv(eventRows));
writeFileSync("exports/participants.csv", toCsv(participantRows));
writeFileSync("exports/weekly.csv", toCsv(weeklyRows));

console.log(`Onaylı katılımcı: ${consented.size}`);
console.log(`Dışa aktarılan olay: ${events.length}  (onayı olmadığı için çıkarılan: ${excluded})`);
console.log("Dosyalar: exports/events.csv, exports/participants.csv, exports/weekly.csv");
