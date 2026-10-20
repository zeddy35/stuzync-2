#!/usr/bin/env node
/**
 * StuZync ekibi açılış duyurularını KENDİ HESABINLA canlıya atar.
 * E-posta ve şifre sadece bu terminalde sorulur, hiçbir yere kaydedilmez.
 * Her gönderi normal kullanıcı gibi güvenlik kurallarından geçer.
 * İlk iki gönderi sabitlenir (yönetici yetkin varsa).
 *
 * Kullanım:  node scripts/post-announcements.mjs
 */
import { readFileSync } from "node:fs";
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

// .env.local içindeki web yapılandırmasını oku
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

function ask(question, hidden = false) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (hidden) {
      rl._writeToOutput = (s) => {
        if (s.includes(question)) rl.output.write(s);
        else rl.output.write("*".repeat(s.length > 2 ? 0 : 1));
      };
    }
    rl.question(question, (a) => {
      rl.close();
      if (hidden) process.stdout.write("\n");
      resolve(a.trim());
    });
  });
}

const POSTS = [
  {
    pin: true,
    text: `StuZync'e hoş geldin! 👋

Burası ADÜ öğrencilerinin ders notlarını, sorularını ve kampüs haberlerini paylaştığı, TÜBİTAK 2209-A destekli yerli bir platform.

Başlamak için:
1️⃣ Profil fotoğrafını ekle
2️⃣ Dersinin ya da kulübünün grubuna katıl, yoksa sen kur
3️⃣ İlk gönderini paylaş: bir soru, bir not, bir duyuru

Birlikte büyüyeceğiz 💚`,
  },
  {
    pin: true,
    text: `Kısa topluluk kuralları 🤝

• Saygılı ol. Hakaret ve nefret söylemi otomatik olarak engellenir.
• Ders materyali paylaşırken telif hakkına dikkat et.
• Uygun olmayan bir içerik görürsen 🚩 ile bildir, moderatörler inceler.
• Kişisel bilgilerini (telefon, adres) herkese açık paylaşma.

Burası hepimizin kampüsü, güzel tutalım ✨`,
  },
  {
    text: `Gruplar StuZync'in kalbi 📚

Her dersin ve kulübün bir grubu olabilir. Grupta:
💬 Sınıf arkadaşlarınla mesajlaşabilir
📎 Not, PDF ve sunum paylaşabilir
📢 Duyuruları takip edebilir
📅 Etkinliklere katılımını bildirebilirsin

Dersinin grubu yoksa ilk kuran sen ol, sınıfın sana teşekkür edecek 😄`,
  },
  {
    text: `StuZync şu an pilot aşamasında 🚀

Her şey senin geri bildirimine göre gelişecek. Bir hata gördüysen, eksik bir özellik varsa ya da aklına bir fikir geldiyse bu gönderinin altına yorum yaz.

En iyi fikirler bir sonraki güncellemede uygulamada olacak 💡`,
  },
  {
    text: `Gizliliğin bizim için önemli 🔒

• Sadece .edu.tr maili olan öğrenciler katılabilir.
• Özel grup mesajların hiçbir şekilde taranmaz ve araştırmaya dahil edilmez.
• TÜBİTAK pilot çalışmasına anonim kullanım verinle katkı vermek tamamen isteğe bağlı. Ayarlar'dan istediğin zaman açıp kapatabilirsin.
• Hesabını silersen profilin ve gönderilerin kalıcı olarak silinir.

Sorun olursa bize yaz 💚`,
  },
];

const email = await ask("E-posta: ");
const password = await ask("Şifre (görünmez): ", true);

const auth = getAuth(app);
const db = getFirestore(app);
let exitCode = 0;
try {
  const { user } = await signInWithEmailAndPassword(auth, email, password);
  if (!user.emailVerified) throw new Error("E-postan doğrulanmamış. Önce uygulamadan doğrula.");
  const profile = (await getDoc(doc(db, "users", user.uid))).data();
  if (!profile) throw new Error("Profil bulunamadı. Önce uygulamaya bir kez giriş yap.");

  // Aynı duyuruları ikinci kez atmamak için kontrol
  const mine = await getDocs(
    query(
      collection(db, "posts"),
      where("university", "==", profile.university),
      where("authorId", "==", user.uid),
      limit(50),
    ),
  );
  const existing = new Set(mine.docs.map((d) => d.get("text")));

  // Sondan başa atılır ki akışta doğru sırada görünsünler (en yeni en üstte)
  for (const p of [...POSTS].reverse()) {
    if (existing.has(p.text)) {
      console.log("↷ Zaten var, atlandı:", p.text.split("\n")[0]);
      continue;
    }
    const ref = doc(collection(db, "posts"));
    await setDoc(ref, {
      authorId: user.uid,
      authorName: profile.displayName,
      university: profile.university,
      text: p.text,
      likedBy: [],
      commentCount: 0,
      hidden: false,
      createdAt: serverTimestamp(),
    });
    console.log("✓ Paylaşıldı:", p.text.split("\n")[0]);
    if (p.pin) {
      try {
        await updateDoc(ref, { pinned: true });
        console.log("  📌 Sabitlendi");
      } catch {
        console.log("  ⚠ Sabitlenemedi (yönetici yetkisi ya da kurallar henüz yüklenmemiş olabilir)");
      }
    }
    await new Promise((r) => setTimeout(r, 1200));
  }
  console.log("\n🎉 Bitti! Uygulamada ana sayfayı yenile.");
} catch (err) {
  exitCode = 1;
  const code = err?.code ?? "";
  if (code.includes("invalid-credential") || code.includes("wrong-password"))
    console.error("✗ E-posta ya da şifre hatalı.");
  else console.error("✗", err?.message ?? err);
} finally {
  await terminate(db).catch(() => {});
  process.exit(exitCode);
}
