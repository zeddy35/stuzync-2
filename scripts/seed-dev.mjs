#!/usr/bin/env node
/**
 * DEMO VERİSİ: sadece bilgisayardaki Firebase emülatörlerine yazar.
 * Canlı projeye (stuzync-2) ASLA dokunmaz: emülatör adresi yoksa ya da proje
 * "demo-" ile başlamıyorsa hiçbir şey yapmadan çıkar.
 *
 * Kullanım:  npm run dev:demo   (Java 11+ gerekir)
 * Giriş:     demo1@ogr.adu.edu.tr / demo1234  (demo1..demo6)
 */
import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, Timestamp } from "firebase-admin/firestore";

const PROJECT = process.env.GCLOUD_PROJECT || "demo-stuzync";
if (
  !process.env.FIRESTORE_EMULATOR_HOST ||
  !process.env.FIREBASE_AUTH_EMULATOR_HOST
) {
  console.error(
    "✋ Emülatör bulunamadı. Bu script sadece `npm run dev:demo` ile çalışır.",
  );
  process.exit(1);
}
if (!PROJECT.startsWith("demo-")) {
  console.error(
    `✋ Proje "${PROJECT}" demo projesi değil. Canlı veriye yazılmaz.`,
  );
  process.exit(1);
}

initializeApp({ projectId: PROJECT });
const auth = getAuth();
const db = getFirestore();

const ago = (min) => Timestamp.fromMillis(Date.now() - min * 60_000);
const inDays = (d, h = 18) => {
  const t = new Date();
  t.setDate(t.getDate() + d);
  t.setHours(h, 0, 0, 0);
  return Timestamp.fromDate(t);
};

const people = [
  {
    id: "demo1",
    name: "Demo Kullanıcı",
    dept: "Bilgisayar Mühendisliği",
    year: 3,
    official: true,
  },
  {
    id: "demo2",
    name: "Elif Yıldız",
    dept: "Bilgisayar Mühendisliği",
    year: 2,
  },
  {
    id: "demo3",
    name: "Mert Kaya",
    dept: "Elektrik-Elektronik Mühendisliği",
    year: 3,
  },
  {
    id: "demo4",
    name: "Zeynep Arslan",
    dept: "Bilgisayar Mühendisliği",
    year: 4,
  },
  { id: "demo5", name: "Can Demir", dept: "Makine Mühendisliği", year: 1 },
  { id: "demo6", name: "Selin Aydın", dept: "İşletme", year: 2 },
];

for (const p of people) {
  const email = `${p.id}@ogr.adu.edu.tr`;
  await auth.deleteUser(p.id).catch(() => {});
  await auth.createUser({
    uid: p.id,
    email,
    password: "demo1234",
    displayName: p.name,
    emailVerified: true,
  });
  await db.doc(`users/${p.id}`).set({
    uid: p.id,
    displayName: p.name,
    university: "adu",
    department: p.dept,
    classYear: p.year,
    researchConsent: false,
    ...(p.official ? { official: true } : {}),
    createdAt: ago(60 * 24 * 7),
  });
  await db.doc(`users/${p.id}/private/account`).set({ email });
}

const all = people.map((p) => p.id);
const groups = [
  {
    id: "g-veri",
    name: "Veri Yapıları ve Algoritmalar",
    type: "class",
    owner: "demo4",
    members: all.slice(0, 5),
  },
  {
    id: "g-tekno",
    name: "TEKNOFEST Kulübü ADÜ",
    type: "community",
    owner: "demo1",
    members: all,
  },
  {
    id: "g-diff",
    name: "Diferansiyel Denklemler",
    type: "class",
    owner: "demo2",
    members: ["demo2", "demo3", "demo5"],
  },
  {
    id: "g-aws",
    name: "AWS Student Builder Group ADÜ",
    type: "community",
    owner: "demo1",
    members: ["demo1", "demo4", "demo6"],
  },
  {
    id: "g-game",
    name: "Oyun Geliştirme Topluluğu",
    type: "community",
    owner: "demo3",
    members: ["demo3", "demo5"],
  },
];
for (const g of groups) {
  await db.doc(`groups/${g.id}`).set({
    name: g.name,
    type: g.type,
    university: "adu",
    ownerId: g.owner,
    memberCount: g.members.length,
    createdAt: ago(60 * 24 * 5),
  });
  for (const uid of g.members) {
    await db.doc(`groups/${g.id}/members/${uid}`).set({
      uid,
      university: "adu",
      joinedAt: ago(60 * 24 * 5),
    });
  }
}

const nameOf = Object.fromEntries(people.map((p) => [p.id, p.name]));
const ann = [
  [
    "g-veri",
    "demo4",
    "Vize konuları açıklandı",
    "Bağlı listeler, yığın/kuyruk ve ağaçlar dahil. Hash tabloları vizede yok.",
    90,
  ],
  [
    "g-tekno",
    "demo1",
    "Takım başvuruları başladı",
    "İHA, yapay zeka ve FPV takımlarına başvurular bu hafta sonuna kadar açık.",
    300,
  ],
  [
    "g-diff",
    "demo2",
    "Ödev 2 teslim tarihi",
    "İkinci ödev cuma 23.59'a kadar sisteme yüklenecek.",
    1440,
  ],
];
for (const [g, a, title, body, min] of ann) {
  await db
    .collection(`groups/${g}/announcements`)
    .add({
      title,
      body,
      authorId: a,
      authorName: nameOf[a],
      createdAt: ago(min),
    });
}

const events = [
  [
    "g-tekno",
    "demo1",
    "Kulüp tanışma toplantısı",
    "Yeni üyelerle tanışıyoruz, takımları anlatıyoruz.",
    "Mühendislik Fakültesi Konferans Salonu",
    inDays(2),
    ["demo2", "demo5"],
  ],
  [
    "g-veri",
    "demo4",
    "Vize öncesi çalışma grubu",
    "Geçmiş yıl sorularını birlikte çözüyoruz.",
    "Kütüphane 2. kat",
    inDays(4, 15),
    ["demo2", "demo3"],
  ],
  [
    "g-aws",
    "demo1",
    "AWS ile ilk sunucunu kur",
    "Uygulamalı atölye, bilgisayarını getir.",
    "Lab 3",
    inDays(9, 14),
    [],
  ],
];
for (const [
  g,
  by,
  title,
  description,
  location,
  startsAt,
  attendees,
] of events) {
  await db.collection(`groups/${g}/events`).add({
    title,
    description,
    location,
    startsAt,
    createdBy: by,
    attendeeIds: attendees,
    createdAt: ago(200),
  });
}

const posts = [
  {
    by: "demo1",
    min: 60 * 24,
    pinned: true,
    text: "StuZync'e hoş geldin! 👋\n\nBurası ADÜ öğrencilerinin ders notlarını, sorularını ve kampüs haberlerini paylaştığı yer. Bir gruba katılarak başla, sonra ilk gönderini at.",
  },
  {
    by: "demo2",
    min: 12,
    text: "Diferansiyel denklemlerde Laplace dönüşümünü anlatan güzel bir kaynak bilen var mı? Hocanın notları biraz hızlı geçiyor 😅",
    likes: ["demo3", "demo5"],
  },
  {
    by: "demo4",
    min: 45,
    text: "Veri Yapıları vize özetimi gruba yükledim. Ağaç dolaşma algoritmaları için bir de görsel tablo hazırladım, işinize yarar umarım 📚",
    likes: ["demo2", "demo3", "demo5", "demo1"],
  },
  {
    by: "demo3",
    min: 180,
    text: "Oyun geliştirme topluluğu olarak bu dönem bir game jam düzenlemek istiyoruz. Godot ya da Unity bilen herkesi bekliyoruz 🎮",
    likes: ["demo5"],
  },
  {
    by: "demo6",
    min: 600,
    text: "Yemekhanede bugün mantı var, haberiniz olsun 😄",
    likes: ["demo2", "demo4", "demo5"],
  },
  {
    by: "demo5",
    min: 1500,
    text: "1. sınıfım, kampüste ders çalışmak için en sakin yer neresi?",
    likes: [],
  },
];
const comments = {
  1: [
    ["demo3", "Paul's Online Notes'a bak, çok net anlatıyor."],
    ["demo4", "Ben de oradan çalışmıştım, kesinlikle öneririm."],
  ],
  2: [["demo2", "Çok teşekkürler, hayat kurtardın!"]],
  5: [
    ["demo4", "Kütüphanenin 3. katı, sabahları bomboş."],
    ["demo6", "Mühendislik kantininin arkası da sakin."],
  ],
};
for (const [i, p] of posts.entries()) {
  const ref = db.collection("posts").doc();
  const cs = comments[i] ?? [];
  await ref.set({
    authorId: p.by,
    authorName: nameOf[p.by],
    university: "adu",
    text: p.text,
    likedBy: p.likes ?? [],
    commentCount: cs.length,
    hidden: false,
    ...(p.pinned ? { pinned: true } : {}),
    createdAt: ago(p.min),
  });
  for (const [j, [by, text]] of cs.entries()) {
    await ref
      .collection("comments")
      .add({
        authorId: by,
        authorName: nameOf[by],
        text,
        hidden: false,
        createdAt: ago(p.min - j - 1),
      });
  }
}

console.log(
  "✅ Demo verisi hazır. Giriş: demo1@ogr.adu.edu.tr / demo1234 (demo1..demo6)",
);
