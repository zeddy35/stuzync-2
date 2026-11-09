// Firestore güvenlik kuralları testleri.
// Çalıştırmak için (Java 21+ gerekir):  cd tests/rules && npm install && npm test
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  addDoc,
  arrayUnion,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  increment,
  arrayRemove,
  updateDoc,
  writeBatch,
} from "firebase/firestore";

let env;

const ali = { uid: "ali", email: "ali@ogr.adu.edu.tr" };
const ayse = { uid: "ayse", email: "ayse@ogr.adu.edu.tr" };
const ege = { uid: "ege", email: "ege@ogr.ege.edu.tr" };

const db = (u, verified = true) =>
  env
    .authenticatedContext(u.uid, { email: u.email, email_verified: verified })
    .firestore();

/** Kuralları atlayarak üyelik belgelerini ve sayacı yazar (test hazırlığı). */
async function setMembers(fs, groupId, uids, university = "adu") {
  for (const uid of uids)
    await setDoc(doc(fs, "groups", groupId, "members", uid), {
      uid,
      university,
      joinedAt: new Date(),
    });
  await updateDoc(doc(fs, "groups", groupId), { memberCount: uids.length });
}

/** İstemci gibi katılma: üyelik belgesi + sayaç tek işlemde. */
function joinBatch(fs, groupId, uid, university = "adu") {
  const b = writeBatch(fs);
  b.set(doc(fs, "groups", groupId, "members", uid), {
    uid,
    university,
    joinedAt: serverTimestamp(),
  });
  b.update(doc(fs, "groups", groupId), {
    memberCount: increment(1),
    lastMemberId: uid,
  });
  return b.commit();
}

/** İstemci gibi ayrılma / çıkarma: üyelik silinir, sayaç azalır. */
function leaveBatch(fs, groupId, uid) {
  const b = writeBatch(fs);
  b.delete(doc(fs, "groups", groupId, "members", uid));
  b.update(doc(fs, "groups", groupId), {
    memberCount: increment(-1),
    lastMemberId: uid,
    adminIds: arrayRemove(uid),
  });
  return b.commit();
}

async function seed() {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const fs = ctx.firestore();
    for (const [u, uni, consent] of [
      [ali, "adu", true],
      [ayse, "adu", false],
      [ege, "ege", true],
    ]) {
      await setDoc(doc(fs, "users", u.uid), {
        uid: u.uid,
        displayName: u.uid,
        email: u.email,
        university: uni,
        researchConsent: consent,
        createdAt: new Date(),
      });
    }
    await setDoc(doc(fs, "groups", "g1"), {
      name: "Veri Yapıları",
      type: "class",
      university: "adu",
      ownerId: "ali",
      memberCount: 1,
      createdAt: new Date(),
    });
    await setMembers(fs, "g1", ["ali"]);
  });
}

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-stuzync",
    firestore: { rules: readFileSync("../../firestore.rules", "utf8") },
  });
});
beforeEach(async () => {
  await env.clearFirestore();
  await seed();
});
afterAll(async () => env?.cleanup());

describe("users", () => {
  const newUser = (u, university) => ({
    uid: u.uid,
    displayName: "Yeni",
    university,
    researchConsent: false,
    createdAt: serverTimestamp(),
  });

  it(".edu.tr olmayan e-posta kayıt olamaz", async () => {
    const gmail = { uid: "x", email: "x@gmail.com" };
    await assertFails(
      setDoc(doc(db(gmail, false), "users", "x"), newUser(gmail, "gmail")),
    );
  });

  it(".edu.tr öğrencisi doğrulama öncesi kendi profilini oluşturabilir", async () => {
    const yeni = { uid: "yeni", email: "yeni@ogr.adu.edu.tr" };
    await assertSucceeds(
      setDoc(doc(db(yeni, false), "users", "yeni"), newUser(yeni, "adu")),
    );
  });

  it("e-posta ile uyuşmayan üniversite yazılamaz", async () => {
    const yeni = { uid: "yeni", email: "yeni@ogr.adu.edu.tr" };
    await assertFails(
      setDoc(doc(db(yeni, false), "users", "yeni"), newUser(yeni, "ege")),
    );
  });

  it("doğrulanmamış kullanıcı profilleri okuyamaz", async () => {
    await assertFails(getDoc(doc(db(ali, false), "users", "ayse")));
    await assertSucceeds(getDoc(doc(db(ali), "users", "ayse")));
  });

  it("e-posta profile yazılamaz, gizli belgeye sadece kendi e-postası yazılır", async () => {
    const yeni = { uid: "yeni", email: "yeni@ogr.adu.edu.tr" };
    const fs = db(yeni, false);
    await assertFails(
      setDoc(doc(fs, "users", "yeni"), { ...newUser(yeni, "adu"), email: yeni.email }),
    );
    await assertFails(
      setDoc(doc(fs, "users/yeni/private/account"), { email: "baska@ogr.adu.edu.tr" }),
    );
    await assertSucceeds(
      setDoc(doc(fs, "users/yeni/private/account"), { email: yeni.email }),
    );
  });

  it("aynı kampüsteki öğrenci başkasının e-postasını okuyamaz", async () => {
    await env.withSecurityRulesDisabled((ctx) =>
      setDoc(doc(ctx.firestore(), "users/ali/private/account"), { email: ali.email }),
    );
    await assertSucceeds(getDoc(doc(db(ali), "users/ali/private/account")));
    await assertFails(getDoc(doc(db(ayse), "users/ali/private/account")));
  });

  it("kullanıcı üniversitesini değiştiremez", async () => {
    await assertFails(
      updateDoc(doc(db(ali), "users", "ali"), { university: "ege" }),
    );
  });

  it("profil fotoğrafı bağlantısını kendisi yazamaz ama kaldırabilir", async () => {
    await assertFails(
      updateDoc(doc(db(ali), "users", "ali"), {
        photoURL: "https://kotu.example/x.jpg",
      }),
    );
    await env.withSecurityRulesDisabled((ctx) =>
      updateDoc(doc(ctx.firestore(), "users", "ali"), {
        photoURL: "https://onayli/x.jpg",
      }),
    );
    await assertSucceeds(
      updateDoc(doc(db(ali), "users", "ali"), { photoURL: deleteField() }),
    );
  });

  it("kendine resmi hesap rozeti veremez", async () => {
    await assertFails(
      updateDoc(doc(db(ali), "users", "ali"), { official: true }),
    );
  });
});

describe("groups", () => {
  const group = (owner, university) => ({
    name: "Algoritmalar",
    type: "class",
    university,
    ownerId: owner.uid,
    memberCount: 1,
    createdAt: serverTimestamp(),
  });
  /** Grup + kurucunun üyeliği tek işlemde (istemci gibi). */
  const create = (u, id, university) => {
    const fs = db(u);
    const b = writeBatch(fs);
    b.set(doc(fs, "groups", id), group(u, university));
    b.set(doc(fs, "groups", id, "members", u.uid), {
      uid: u.uid,
      university: "adu",
      joinedAt: serverTimestamp(),
    });
    return b.commit();
  };

  it("kendi üniversitesinde grup açabilir, başka üniversitede açamaz", async () => {
    await assertSucceeds(create(ayse, "gy", "adu"));
    await assertFails(create(ayse, "gz", "ege"));
  });

  it("kurucunun üyeliği olmadan grup açılamaz", async () => {
    await assertFails(setDoc(doc(db(ayse), "groups", "gx"), group(ayse, "adu")));
  });

  it("üye sayacı üyeliksiz oynatılamaz", async () => {
    await assertFails(
      updateDoc(doc(db(ayse), "groups", "g1"), {
        memberCount: increment(1),
        lastMemberId: "ayse",
      }),
    );
    await assertFails(
      updateDoc(doc(db(ayse), "groups", "g1"), { memberCount: 99 }),
    );
  });

  it("sayacı artırmadan üyelik eklenemez", async () => {
    await assertFails(
      setDoc(doc(db(ayse), "groups/g1/members/ayse"), {
        uid: "ayse",
        university: "adu",
        joinedAt: serverTimestamp(),
      }),
    );
  });

  it("kendi üyeliklerini listeleyebilir (collectionGroup)", async () => {
    const { collectionGroup, query, where, getDocs } = await import(
      "firebase/firestore"
    );
    await assertSucceeds(
      getDocs(
        query(collectionGroup(db(ali), "members"), where("uid", "==", "ali")),
      ),
    );
  });

  it("başka üniversitenin grubunu göremez", async () => {
    await assertSucceeds(getDoc(doc(db(ayse), "groups", "g1")));
    await assertFails(getDoc(doc(db(ege), "groups", "g1")));
  });

  it("sadece kendini gruba ekleyebilir", async () => {
    await assertFails(joinBatch(db(ayse), "g1", "baskasi"));
    await assertSucceeds(joinBatch(db(ayse), "g1", "ayse"));
    // İkinci kez katılma reddedilir (sayaç iki kez artmaz)
    await assertFails(joinBatch(db(ayse), "g1", "ayse"));
  });

  it("üye ayrılabilir, kurucu ayrılamaz; başkasını sadece kurucu çıkarır", async () => {
    await env.withSecurityRulesDisabled((ctx) =>
      setMembers(ctx.firestore(), "g1", ["ali", "ayse"]),
    );
    await assertFails(leaveBatch(db(ali), "g1", "ali"));
    await assertSucceeds(leaveBatch(db(ayse), "g1", "ayse"));
    await env.withSecurityRulesDisabled((ctx) =>
      setMembers(ctx.firestore(), "g1", ["ali", "ayse"]),
    );
    await assertSucceeds(leaveBatch(db(ali), "g1", "ayse"));
  });
});

describe("messages", () => {
  const msg = (u) => ({
    text: "Merhaba",
    authorId: u.uid,
    authorName: u.uid,
    createdAt: serverTimestamp(),
  });

  it("üye mesaj yazıp okuyabilir, üye olmayan yapamaz", async () => {
    await assertSucceeds(
      addDoc(collection(db(ali), "groups/g1/messages"), msg(ali)),
    );
    await assertFails(
      addDoc(collection(db(ayse), "groups/g1/messages"), msg(ayse)),
    );
    await assertFails(getDoc(doc(db(ayse), "groups/g1/messages/m1")));
  });

  it("başkası adına mesaj yazılamaz", async () => {
    await assertFails(
      addDoc(collection(db(ali), "groups/g1/messages"), msg(ayse)),
    );
  });
});

describe("events (araştırma ölçümü)", () => {
  const ev = (u) => ({
    uid: u.uid,
    type: "session_start",
    createdAt: serverTimestamp(),
  });

  it("onay veren kullanıcı olay yazabilir", async () => {
    await assertSucceeds(addDoc(collection(db(ali), "events"), ev(ali)));
  });

  it("onay vermeyen kullanıcı olay yazamaz", async () => {
    await assertFails(addDoc(collection(db(ayse), "events"), ev(ayse)));
  });

  it("hiç kimse olayları okuyamaz", async () => {
    await assertFails(getDoc(doc(db(ali), "events", "any")));
  });
});

describe("files (paylaşılan dosya meta verisi)", () => {
  const meta = (u, fileId = "f1") => ({
    name: "ders-notu.pdf",
    size: 1024,
    contentType: "application/pdf",
    storagePath: `groups/g1/${fileId}`,
    moderation: "none",
    uploaderId: u.uid,
    uploaderName: u.uid,
    createdAt: serverTimestamp(),
  });

  it("üye dosya paylaşabilir, üye olmayan paylaşamaz", async () => {
    await assertSucceeds(setDoc(doc(db(ali), "groups/g1/files/f1"), meta(ali)));
    await assertFails(
      setDoc(doc(db(ayse), "groups/g1/files/f2"), meta(ayse, "f2")),
    );
  });

  it("storagePath başka bir yolu gösteremez", async () => {
    await assertFails(
      setDoc(doc(db(ali), "groups/g1/files/f1"), {
        ...meta(ali),
        storagePath: "groups/baska/f1",
      }),
    );
  });

  it("20 MB üstü dosya kaydedilemez", async () => {
    await assertFails(
      setDoc(doc(db(ali), "groups/g1/files/f1"), {
        ...meta(ali),
        size: 21 * 1024 * 1024,
      }),
    );
  });

  it("üye olmayan dosya listesini okuyamaz", async () => {
    await assertFails(getDoc(doc(db(ayse), "groups/g1/files/f1")));
  });
});

describe("announcements", () => {
  const ann = (u) => ({
    title: "Vize tarihi açıklandı",
    body: "Vize 12 Kasım'da.",
    authorId: u.uid,
    authorName: u.uid,
    createdAt: serverTimestamp(),
  });

  it("sadece grup sahibi duyuru yayınlayabilir", async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setMembers(ctx.firestore(), "g1", ["ali", "ayse"]);
    });
    await assertSucceeds(
      setDoc(doc(db(ali), "groups/g1/announcements/a1"), ann(ali)),
    );
    await assertFails(
      setDoc(doc(db(ayse), "groups/g1/announcements/a2"), ann(ayse)),
    );
  });

  it("üye duyuruları okuyabilir, üye olmayan okuyamaz", async () => {
    await assertSucceeds(getDoc(doc(db(ali), "groups/g1/announcements/a1")));
    await assertFails(getDoc(doc(db(ayse), "groups/g1/announcements/a1")));
  });
});

describe("events (kampüs etkinlikleri)", () => {
  const ev = (u) => ({
    title: "Hackathon tanıtımı",
    description: "",
    location: "B-201",
    startsAt: new Date(Date.now() + 86400000),
    createdBy: u.uid,
    attendeeIds: [],
    createdAt: serverTimestamp(),
  });

  beforeEach(async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      const fs = ctx.firestore();
      await setMembers(fs, "g1", ["ali", "ayse"]);
      await setDoc(doc(fs, "groups/g1/events/e1"), {
        ...ev(ali),
        createdAt: new Date(),
      });
    });
  });

  it("sadece grup sahibi etkinlik oluşturabilir", async () => {
    await assertSucceeds(setDoc(doc(db(ali), "groups/g1/events/e2"), ev(ali)));
    await assertFails(setDoc(doc(db(ayse), "groups/g1/events/e3"), ev(ayse)));
  });

  it("üye sadece kendini katılımcı olarak ekleyebilir", async () => {
    await assertSucceeds(
      updateDoc(doc(db(ayse), "groups/g1/events/e1"), {
        attendeeIds: arrayUnion("ayse"),
      }),
    );
    await assertFails(
      updateDoc(doc(db(ayse), "groups/g1/events/e1"), {
        attendeeIds: arrayUnion("baskasi"),
      }),
    );
  });

  it("üye etkinliğin başlığını değiştiremez", async () => {
    await assertFails(
      updateDoc(doc(db(ayse), "groups/g1/events/e1"), { title: "Değişti" }),
    );
  });
});

describe("posts (kampüs akışı)", () => {
  const post = (u, university = "adu") => ({
    authorId: u.uid,
    authorName: u.uid,
    university,
    text: "Yarınki sınav için çalışma grubu kuruyoruz!",
    likedBy: [],
    commentCount: 0,
    hidden: false,
    createdAt: serverTimestamp(),
  });

  beforeEach(async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "posts/p1"), {
        ...post(ali),
        createdAt: new Date(),
      });
    });
  });

  it("kendi üniversitesine gönderi atabilir, başka üniversiteye atamaz", async () => {
    await assertSucceeds(setDoc(doc(db(ayse), "posts/p2"), post(ayse)));
    await assertFails(setDoc(doc(db(ayse), "posts/p3"), post(ayse, "ege")));
  });

  it("gönderisini kendisi sabitleyemez", async () => {
    await assertFails(
      setDoc(doc(db(ayse), "posts/p5"), { ...post(ayse), pinned: true }),
    );
  });

  it("başka adına gönderi atılamaz", async () => {
    await assertFails(setDoc(doc(db(ayse), "posts/p4"), post(ali)));
  });

  it("başka üniversitenin gönderisini göremez", async () => {
    await assertSucceeds(getDoc(doc(db(ayse), "posts/p1")));
    await assertFails(getDoc(doc(db(ege), "posts/p1")));
  });

  it("sadece kendi beğenisini ekleyebilir", async () => {
    await assertSucceeds(
      updateDoc(doc(db(ayse), "posts/p1"), { likedBy: arrayUnion("ayse") }),
    );
    await assertFails(
      updateDoc(doc(db(ayse), "posts/p1"), { likedBy: arrayUnion("baskasi") }),
    );
  });

  it("gönderi metni başkası tarafından değiştirilemez", async () => {
    await assertFails(
      updateDoc(doc(db(ayse), "posts/p1"), { text: "hacklendi" }),
    );
  });

  it("yorum sayacı sadece gerçek yorumla birlikte değişir", async () => {
    // Yorumsuz sayaç oynatma
    await assertFails(
      updateDoc(doc(db(ayse), "posts/p1"), { commentCount: 1, lastCommentId: "yok" }),
    );
    await assertFails(
      updateDoc(doc(db(ayse), "posts/p1"), { commentCount: 50 }),
    );
    // Yorum + sayaç aynı işlemde
    const fs = db(ayse);
    const batch = writeBatch(fs);
    batch.set(doc(fs, "posts/p1/comments/c1"), {
      authorId: "ayse",
      authorName: "ayse",
      text: "güzel",
      hidden: false,
      createdAt: serverTimestamp(),
    });
    batch.update(doc(fs, "posts/p1"), { commentCount: 1, lastCommentId: "c1" });
    await assertSucceeds(batch.commit());
    // Aynı yorumla ikinci kez artırılamaz
    await assertFails(
      updateDoc(doc(fs, "posts/p1"), { commentCount: 2, lastCommentId: "c1" }),
    );
    // Silme + azaltma aynı işlemde
    const del = writeBatch(fs);
    del.delete(doc(fs, "posts/p1/comments/c1"));
    del.update(doc(fs, "posts/p1"), { commentCount: 0, lastCommentId: "c1" });
    await assertSucceeds(del.commit());
  });
});

describe("kenar durumları", () => {
  it("başka üniversiteden öğrenci profilleri (e-postalar) göremez", async () => {
    await assertFails(getDoc(doc(db(ege), "users", "ali")));
    await assertSucceeds(getDoc(doc(db(ayse), "users", "ali")));
  });

  it("doğrulanmamış kullanıcı kendi profilini okuyabilir", async () => {
    await assertSucceeds(getDoc(doc(db(ali, false), "users", "ali")));
  });

  it("kayıtta tek harflik ad reddedilir", async () => {
    const yeni = { uid: "yeni", email: "yeni@ogr.adu.edu.tr" };
    await assertFails(
      setDoc(doc(db(yeni, false), "users", "yeni"), {
        uid: "yeni",
        displayName: "a",
        university: "adu",
        researchConsent: false,
        createdAt: serverTimestamp(),
      }),
    );
  });

  it("geçmiş tarihli etkinlik oluşturulamaz", async () => {
    await assertFails(
      setDoc(doc(db(ali), "groups/g1/events/eski"), {
        title: "Geçmiş etkinlik",
        description: "",
        location: "",
        startsAt: new Date(Date.now() - 3 * 86400000),
        createdBy: "ali",
        attendeeIds: [],
        createdAt: serverTimestamp(),
      }),
    );
  });

  it("yorum sayacı negatife inemez", async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "posts/p0"), {
        authorId: "ali",
        authorName: "ali",
        university: "adu",
        text: "x",
        likedBy: [],
        commentCount: 0,
        hidden: false,
        createdAt: new Date(),
      });
    });
    await assertFails(
      updateDoc(doc(db(ayse), "posts/p0"), { commentCount: -1, lastCommentId: "x" }),
    );
  });
});

describe("moderasyon", () => {
  const mod = { uid: "mod", email: "mod@ogr.adu.edu.tr" };
  const post = (u, text) => ({
    authorId: u.uid,
    authorName: u.uid,
    university: "adu",
    text,
    likedBy: [],
    commentCount: 0,
    hidden: false,
    createdAt: serverTimestamp(),
  });

  beforeEach(async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      const fs = ctx.firestore();
      await setDoc(doc(fs, "users", "mod"), {
        uid: "mod",
        displayName: "Moderatör",
        email: mod.email,
        university: "adu",
        researchConsent: false,
        createdAt: new Date(),
      });
      await setDoc(doc(fs, "moderators", "mod"), { university: "adu" });
      await setDoc(doc(fs, "posts/kotu"), {
        ...post(ali, "normal metin"),
        createdAt: new Date(),
      });
    });
  });

  it("küfürlü gönderi sunucu tarafında reddedilir", async () => {
    await assertFails(setDoc(doc(db(ali), "posts/k1"), post(ali, "bu ne amk")));
    await assertFails(
      setDoc(doc(db(ali), "posts/k2"), post(ali, "Siktir git")),
    );
    await assertSucceeds(
      setDoc(doc(db(ali), "posts/k3"), post(ali, "Şikayet dilekçesi hazır")),
    );
    // Kısaltma hakaretler tek kelime olarak engellenir, kelime içinde geçmesi sorun değil
    await assertFails(setDoc(doc(db(ali), "posts/k4"), post(ali, "Meşhur oe")));
    await assertSucceeds(
      setDoc(doc(db(ali), "posts/k5"), post(ali, "Poem ve Oecd raporu")),
    );
  });

  it("küfürlü ad ile kayıt reddedilir", async () => {
    const yeni = { uid: "yeni", email: "yeni@ogr.adu.edu.tr" };
    await assertFails(
      setDoc(doc(db(yeni, false), "users", "yeni"), {
        uid: "yeni",
        displayName: "Orospu Çocuğu",
        university: "adu",
        researchConsent: false,
        createdAt: serverTimestamp(),
      }),
    );
  });

  it("gizli (hidden: true) gönderi oluşturulamaz", async () => {
    await assertFails(
      setDoc(doc(db(ali), "posts/h1"), { ...post(ali, "x"), hidden: true }),
    );
  });

  it("öğrenci içerik bildirebilir, aynı içeriği ikinci kez bildiremez", async () => {
    const report = {
      reporterId: "ayse",
      university: "adu",
      targetType: "post",
      targetPath: "posts/kotu",
      targetKey: "posts~kotu",
      targetAuthorId: "ali",
      reason: "harassment",
      note: "",
      status: "open",
      source: "user",
      createdAt: serverTimestamp(),
    };
    await assertSucceeds(
      setDoc(doc(db(ayse), "reports/ayse__posts~kotu"), report),
    );
    await assertFails(
      setDoc(doc(db(ayse), "reports/ayse__posts~kotu"), report),
    );
    await assertFails(getDoc(doc(db(ayse), "reports/ayse__posts~kotu")));
  });

  it("moderatör bildirimleri okur, gönderiyi gizler ve kullanıcıyı kısıtlar", async () => {
    await assertSucceeds(
      updateDoc(doc(db(mod), "posts/kotu"), { hidden: true }),
    );
    await assertSucceeds(
      updateDoc(doc(db(mod), "users/ali"), { banned: true }),
    );
    // Öğrenci bunları yapamaz
    await assertFails(updateDoc(doc(db(ayse), "posts/kotu"), { hidden: true }));
    await assertFails(updateDoc(doc(db(ayse), "users/ali"), { banned: true }));
    await assertFails(updateDoc(doc(db(ali), "users/ali"), { banned: false }));
  });

  it("kısıtlanan kullanıcı paylaşım yapamaz ama okuyabilir", async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "restrictions", ali.email), {
        uid: "ali",
        displayName: "ali",
        university: "adu",
        banned: true,
        nameLocked: false,
        updatedBy: "mod",
        updatedAt: new Date(),
      });
    });
    await assertFails(setDoc(doc(db(ali), "posts/b1"), post(ali, "merhaba")));
    await assertSucceeds(getDoc(doc(db(ali), "posts/kotu")));
  });

  it("başka üniversitenin moderatörü müdahale edemez", async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "moderators", "ege"), {
        university: "ege",
      });
    });
    await assertFails(updateDoc(doc(db(ege), "posts/kotu"), { hidden: true }));
    await assertFails(updateDoc(doc(db(ege), "users/ali"), { banned: true }));
  });
});

describe("yönetici (admin)", () => {
  beforeEach(async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      const fs = ctx.firestore();
      await setDoc(doc(fs, "admins", "ali"), { note: "kurucu" });
      await setDoc(doc(fs, "posts", "pa"), {
        authorId: "ayse",
        authorName: "ayse",
        university: "adu",
        text: "merhaba",
        likedBy: [],
        commentCount: 0,
        hidden: false,
        createdAt: new Date(),
      });
    });
  });

  it("yönetici gönderi sabitleyebilir, öğrenci sabitleyemez", async () => {
    await assertSucceeds(
      updateDoc(doc(db(ali), "posts", "pa"), { pinned: true }),
    );
    await assertFails(
      updateDoc(doc(db(ayse), "posts", "pa"), { pinned: false }),
    );
  });

  it("yönetici moderatör atayabilir, öğrenci atayamaz", async () => {
    const grant = (by) => ({
      university: "adu",
      grantedBy: by,
      createdAt: serverTimestamp(),
    });
    await assertFails(
      setDoc(doc(db(ayse), "moderators", "ayse"), grant("ayse")),
    );
    await assertSucceeds(
      setDoc(doc(db(ali), "moderators", "ayse"), grant("ali")),
    );
  });

  it("yönetici başka üniversiteye moderatör atarken üniversiteyi değiştiremez", async () => {
    await assertFails(
      setDoc(doc(db(ali), "moderators", "ege"), {
        university: "adu",
        grantedBy: "ali",
        createdAt: serverTimestamp(),
      }),
    );
  });

  it("yönetici rozet verebilir; kimse kendini yönetici yapamaz", async () => {
    await assertSucceeds(
      updateDoc(doc(db(ali), "users", "ayse"), { official: true }),
    );
    await assertFails(setDoc(doc(db(ayse), "admins", "ayse"), { x: 1 }));
  });

  it("araştırma olaylarını sadece yönetici okuyabilir", async () => {
    await env.withSecurityRulesDisabled((ctx) =>
      setDoc(doc(ctx.firestore(), "events", "e1"), {
        uid: "ali",
        type: "session_start",
        createdAt: new Date(),
      }),
    );
    await assertSucceeds(getDoc(doc(db(ali), "events", "e1")));
    await assertFails(getDoc(doc(db(ayse), "events", "e1")));
  });
});

describe("deneyimler (profil)", () => {
  const exp = (over = {}) => ({
    org: "TEKNOFEST Kulübü ADÜ",
    role: "Başkan",
    start: "2026-09",
    end: null,
    ...over,
  });

  it("kendi deneyimini ekler, başkasına ekleyemez", async () => {
    await assertSucceeds(
      setDoc(doc(db(ali), "users/ali/experiences/e1"), exp()),
    );
    await assertFails(setDoc(doc(db(ayse), "users/ali/experiences/e2"), exp()));
  });

  it("geçersiz tarih ve küfürlü görev reddedilir", async () => {
    await assertFails(
      setDoc(
        doc(db(ali), "users/ali/experiences/e3"),
        exp({ start: "2026-13" }),
      ),
    );
    await assertFails(
      setDoc(
        doc(db(ali), "users/ali/experiences/e4"),
        exp({ start: "2026-09", end: "2025-01" }),
      ),
    );
    await assertFails(
      setDoc(
        doc(db(ali), "users/ali/experiences/e5"),
        exp({ role: "amk başkanı" }),
      ),
    );
  });

  it("aynı üniversite görür, başka üniversite göremez", async () => {
    await env.withSecurityRulesDisabled((ctx) =>
      setDoc(doc(ctx.firestore(), "users/ali/experiences/e6"), exp()),
    );
    await assertSucceeds(getDoc(doc(db(ayse), "users/ali/experiences/e6")));
    await assertFails(getDoc(doc(db(ege), "users/ali/experiences/e6")));
  });

  it("küfürlü başlık kaydedilemez", async () => {
    await assertSucceeds(
      updateDoc(doc(db(ali), "users", "ali"), {
        headline: "Bilgisayar Müh. öğrencisi",
      }),
    );
    await assertFails(
      updateDoc(doc(db(ali), "users", "ali"), { headline: "siktir" }),
    );
  });
});

describe("gönderi düzenleme", () => {
  beforeEach(async () => {
    await env.withSecurityRulesDisabled((ctx) =>
      setDoc(doc(ctx.firestore(), "posts", "pe"), {
        authorId: "ayse",
        authorName: "ayse",
        university: "adu",
        text: "ilk hali",
        likedBy: [],
        commentCount: 0,
        hidden: false,
        createdAt: new Date(),
      }),
    );
  });

  it("yazar düzenleyebilir, başkası düzenleyemez", async () => {
    const edit = { text: "yeni hali", editedAt: serverTimestamp() };
    await assertSucceeds(updateDoc(doc(db(ayse), "posts", "pe"), edit));
    await assertFails(updateDoc(doc(db(ali), "posts", "pe"), edit));
  });

  it("düzenlerken küfür eklenemez ve gizli gönderi açılamaz", async () => {
    await assertFails(
      updateDoc(doc(db(ayse), "posts", "pe"), {
        text: "siktir",
        editedAt: serverTimestamp(),
      }),
    );
    await assertFails(
      updateDoc(doc(db(ayse), "posts", "pe"), {
        text: "yeni",
        hidden: false,
        pinned: true,
        editedAt: serverTimestamp(),
      }),
    );
  });
});

describe("gönderi ekleri", () => {
  const base = (u, extra = {}) => ({
    authorId: u.uid,
    authorName: u.uid,
    university: "adu",
    text: "",
    likedBy: [],
    commentCount: 0,
    hidden: false,
    createdAt: serverTimestamp(),
    ...extra,
  });
  const img = (uid, postId, over = {}) => ({
    type: "image",
    path: `posts/${uid}/${postId}/img-1.jpg`,
    url: `https://firebasestorage.googleapis.com/v0/b/demo.appspot.com/o/posts%2F${uid}%2F${postId}%2Fimg-1.jpg?alt=media&token=x`,
    name: "foto.jpg",
    size: 1000,
    contentType: "image/jpeg",
    ...over,
  });

  it("sadece görselli (metinsiz) gönderi atılabilir", async () => {
    await assertSucceeds(
      setDoc(
        doc(db(ayse), "posts/pi1"),
        base(ayse, { attachments: [img("ayse", "pi1")] }),
      ),
    );
  });

  it("boş gönderi atılamaz", async () => {
    await assertFails(setDoc(doc(db(ayse), "posts/pi2"), base(ayse)));
  });

  it("dış bağlantı ya da başkasının dosyası eklenemez", async () => {
    await assertFails(
      setDoc(
        doc(db(ayse), "posts/pi3"),
        base(ayse, {
          attachments: [
            img("ayse", "pi3", { url: "https://kotu.example/x.jpg" }),
          ],
        }),
      ),
    );
    await assertFails(
      setDoc(
        doc(db(ayse), "posts/pi4"),
        base(ayse, { attachments: [img("ali", "pi4")] }),
      ),
    );
  });

  it("en fazla 5 ek", async () => {
    const six = Array.from({ length: 6 }, () => img("ayse", "pi5"));
    await assertFails(
      setDoc(doc(db(ayse), "posts/pi5"), base(ayse, { attachments: six })),
    );
  });
});

describe("grup yöneticileri ve kanallar", () => {
  beforeEach(async () => {
    await env.withSecurityRulesDisabled((ctx) =>
      setMembers(ctx.firestore(), "g1", ["ali", "ayse"]),
    );
  });
  const chan = (by, adminOnly = false) => ({
    name: "vize-calisma",
    adminOnly,
    createdBy: by,
    createdAt: serverTimestamp(),
  });

  it("kurucu yönetici atar; üye kendini yönetici yapamaz", async () => {
    await assertFails(
      updateDoc(doc(db(ayse), "groups", "g1"), { adminIds: ["ayse"] }),
    );
    await assertSucceeds(
      updateDoc(doc(db(ali), "groups", "g1"), { adminIds: ["ayse"] }),
    );
  });

  it("üye olmayan yönetici yapılamaz", async () => {
    await assertFails(
      updateDoc(doc(db(ali), "groups", "g1"), { adminIds: ["ege"] }),
    );
  });

  it("yönetici kanal açar, üye açamaz", async () => {
    await assertFails(
      setDoc(doc(db(ayse), "groups/g1/channels/c1"), chan("ayse")),
    );
    await env.withSecurityRulesDisabled((ctx) =>
      updateDoc(doc(ctx.firestore(), "groups", "g1"), { adminIds: ["ayse"] }),
    );
    await assertSucceeds(
      setDoc(doc(db(ayse), "groups/g1/channels/c1"), chan("ayse")),
    );
  });

  it("sadece-yönetici kanalına üye yazamaz, kurucu yazar", async () => {
    await env.withSecurityRulesDisabled((ctx) =>
      setDoc(doc(ctx.firestore(), "groups/g1/channels/duyuru"), {
        name: "duyuru",
        adminOnly: true,
        createdBy: "ali",
        createdAt: new Date(),
      }),
    );
    const msg = (u) => ({
      authorId: u.uid,
      authorName: u.uid,
      text: "selam",
      createdAt: serverTimestamp(),
    });
    await assertFails(
      setDoc(doc(db(ayse), "groups/g1/channels/duyuru/messages/m1"), msg(ayse)),
    );
    await assertSucceeds(
      setDoc(doc(db(ali), "groups/g1/channels/duyuru/messages/m2"), msg(ali)),
    );
  });

  it("kurucu üye çıkarabilir; üye başkasını çıkaramaz", async () => {
    await assertFails(leaveBatch(db(ayse), "g1", "ali"));
    await assertSucceeds(leaveBatch(db(ali), "g1", "ayse"));
  });

  it("çıkarılan yönetici aynı işlemde yöneticilikten düşer, yetkisi kalmaz", async () => {
    await env.withSecurityRulesDisabled((ctx) =>
      updateDoc(doc(ctx.firestore(), "groups", "g1"), { adminIds: ["ayse"] }),
    );
    await assertSucceeds(leaveBatch(db(ali), "g1", "ayse"));
    await assertFails(
      setDoc(doc(db(ayse), "groups/g1/channels/c9"), chan("ayse")),
    );
  });
});

describe("topluluk fotoğrafı ve açıklaması", () => {
  it("kurucu açıklama yazar, fotoğraf bağlantısını kendisi yazamaz", async () => {
    await assertSucceeds(
      updateDoc(doc(db(ali), "groups", "g1"), {
        description: "Algoritma çalışma grubu",
      }),
    );
    await assertFails(
      updateDoc(doc(db(ali), "groups", "g1"), {
        photoURL: "https://kotu.example/x.jpg",
      }),
    );
  });

  it("grup oluştururken fotoğraf bağlantısı eklenemez", async () => {
    await assertFails(
      setDoc(doc(db(ali), "groups/g9"), {
        name: "Yeni",
        type: "community",
        university: "adu",
        ownerId: "ali",
        memberCount: 1,
        photoURL: "https://kotu.example/x.jpg",
        createdAt: serverTimestamp(),
      }),
    );
  });
});

describe("resmi StuZync hesabı ve isim taklidi", () => {
  const p = (u, extra = {}) => ({
    authorId: u.uid,
    authorName: u.uid,
    university: "adu",
    text: "merhaba",
    likedBy: [],
    commentCount: 0,
    hidden: false,
    createdAt: serverTimestamp(),
    ...extra,
  });

  it("öğrenci başkasının adıyla ya da StuZync adıyla paylaşamaz", async () => {
    await assertFails(
      setDoc(doc(db(ayse), "posts/o1"), p(ayse, { authorName: "ali" })),
    );
    await assertFails(
      setDoc(
        doc(db(ayse), "posts/o2"),
        p(ayse, { authorName: "StuZync", asOfficial: true }),
      ),
    );
  });

  it("yönetici StuZync olarak paylaşabilir", async () => {
    await env.withSecurityRulesDisabled((ctx) =>
      setDoc(doc(ctx.firestore(), "admins", "ali"), { role: "kurucu" }),
    );
    await assertSucceeds(
      setDoc(
        doc(db(ali), "posts/o3"),
        p(ali, { authorName: "StuZync", asOfficial: true }),
      ),
    );
  });

  it("mesajda başkasının adı kullanılamaz", async () => {
    await assertFails(
      setDoc(doc(db(ali), "groups/g1/messages/mx"), {
        authorId: "ali",
        authorName: "ayse",
        text: "selam",
        createdAt: serverTimestamp(),
      }),
    );
  });
});

describe("bildirimler", () => {
  beforeEach(async () => {
    await env.withSecurityRulesDisabled((ctx) =>
      setDoc(doc(ctx.firestore(), "users/ali/notifications/n1"), {
        type: "like",
        actorId: "ayse",
        actorName: "ayse",
        link: "/post/x",
        text: "",
        read: false,
        createdAt: new Date(),
      }),
    );
  });

  it("kendi bildirimini okur ve okundu yapar; başkası okuyamaz", async () => {
    await assertSucceeds(getDoc(doc(db(ali), "users/ali/notifications/n1")));
    await assertSucceeds(
      updateDoc(doc(db(ali), "users/ali/notifications/n1"), { read: true }),
    );
    await assertFails(getDoc(doc(db(ayse), "users/ali/notifications/n1")));
  });

  it("kimse istemciden bildirim oluşturamaz", async () => {
    await assertFails(
      setDoc(doc(db(ayse), "users/ali/notifications/sahte"), {
        type: "like",
        actorId: "ayse",
        actorName: "ayse",
        link: "https://kotu.example",
        text: "",
        read: false,
      }),
    );
  });

  it("kayıtta koşul sürümü sadece sunucu zamanıyla kaydedilir", async () => {
    const u = { uid: "yeni", email: "yeni@ogr.adu.edu.tr" };
    await assertSucceeds(
      setDoc(doc(db(u, false), "users", "yeni"), {
        uid: "yeni",
        displayName: "Yeni",
        university: "adu",
        researchConsent: false,
        termsVersion: "2026-10-20",
        termsAcceptedAt: serverTimestamp(),
        createdAt: serverTimestamp(),
      }),
    );
  });
});

describe("birebir mesajlar (DM)", () => {
  const conv = (a, b, uni = "adu") => ({
    members: [a, b].sort(),
    university: uni,
    readAt: {},
    createdAt: serverTimestamp(),
    lastAt: serverTimestamp(),
  });

  it("aynı üniversitedeki biriyle konuşma açılır, başka üniversiteyle açılamaz", async () => {
    await assertSucceeds(
      setDoc(doc(db(ali), "conversations/ali_ayse"), conv("ali", "ayse")),
    );
    await assertFails(
      setDoc(doc(db(ali), "conversations/ali_ege"), conv("ali", "ege")),
    );
  });

  it("üçüncü kişi konuşmayı ve mesajları okuyamaz", async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "conversations/ali_ayse"), {
        members: ["ali", "ayse"],
        university: "adu",
        readAt: {},
        createdAt: new Date(),
        lastAt: new Date(),
      });
      await setDoc(doc(ctx.firestore(), "conversations/ali_ayse/messages/m1"), {
        authorId: "ali",
        authorName: "ali",
        text: "selam",
        createdAt: new Date(),
      });
    });
    await assertSucceeds(
      getDoc(doc(db(ayse), "conversations/ali_ayse/messages/m1")),
    );
    await assertFails(
      getDoc(doc(db(ege), "conversations/ali_ayse/messages/m1")),
    );
  });

  it("karşı tarafın okundu bilgisini değiştiremez", async () => {
    await env.withSecurityRulesDisabled((ctx) =>
      setDoc(doc(ctx.firestore(), "conversations/ali_ayse"), {
        members: ["ali", "ayse"],
        university: "adu",
        readAt: {},
        createdAt: new Date(),
        lastAt: new Date(),
      }),
    );
    await assertSucceeds(
      updateDoc(doc(db(ali), "conversations/ali_ayse"), {
        "readAt.ali": serverTimestamp(),
      }),
    );
    await assertFails(
      updateDoc(doc(db(ali), "conversations/ali_ayse"), {
        "readAt.ayse": serverTimestamp(),
      }),
    );
  });
});

describe("hata kayıtları", () => {
  const err = (uid) => ({
    uid,
    message: "TypeError",
    stack: "",
    path: "/feed",
    ua: "test",
    createdAt: serverTimestamp(),
  });
  it("öğrenci hata yazar ama okuyamaz", async () => {
    await assertSucceeds(setDoc(doc(db(ayse), "clientErrors/e1"), err("ayse")));
    await assertFails(getDoc(doc(db(ayse), "clientErrors/e1")));
    await assertFails(setDoc(doc(db(ayse), "clientErrors/e2"), err("ali")));
  });
});

describe("yorum yanıtları", () => {
  beforeEach(async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      const fs = ctx.firestore();
      await setDoc(doc(fs, "posts", "pr"), {
        authorId: "ali",
        authorName: "ali",
        university: "adu",
        text: "soru",
        likedBy: [],
        commentCount: 1,
        hidden: false,
        createdAt: new Date(),
      });
      await setDoc(doc(fs, "posts/pr/comments/c1"), {
        authorId: "ali",
        authorName: "ali",
        text: "ilk yorum",
        hidden: false,
        createdAt: new Date(),
      });
    });
  });
  const reply = (id) => ({
    authorId: "ayse",
    authorName: "ayse",
    text: "katılıyorum",
    hidden: false,
    replyTo: { id, authorId: "ali", authorName: "ali" },
    createdAt: serverTimestamp(),
  });

  it("var olan yoruma yanıt verilir, olmayana verilemez", async () => {
    await assertSucceeds(
      setDoc(doc(db(ayse), "posts/pr/comments/r1"), reply("c1")),
    );
    await assertFails(
      setDoc(doc(db(ayse), "posts/pr/comments/r2"), reply("yok")),
    );
  });
});

describe("takip ve topluluk takibi", () => {
  const f = (follower, target, uni = "adu") => ({
    followerId: follower,
    targetId: target,
    university: uni,
    createdAt: serverTimestamp(),
  });

  it("aynı üniversiteden birini ve StuZync'i takip eder; kendini ve başkası adına takip edemez", async () => {
    await assertSucceeds(
      setDoc(doc(db(ayse), "follows/ayse__ali"), f("ayse", "ali")),
    );
    await assertSucceeds(
      setDoc(doc(db(ayse), "follows/ayse__stuzync"), f("ayse", "stuzync")),
    );
    await assertFails(
      setDoc(doc(db(ayse), "follows/ayse__ayse"), f("ayse", "ayse")),
    );
    await assertFails(
      setDoc(doc(db(ayse), "follows/ali__ege"), f("ali", "ege")),
    );
  });

  it("başka üniversiteden kişi takip edilemez", async () => {
    await assertFails(
      setDoc(doc(db(ayse), "follows/ayse__ege"), f("ayse", "ege")),
    );
  });

  it("topluluğu takip eden üye olmadan duyuruları okur, mesajları okuyamaz", async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      const fs = ctx.firestore();
      await setDoc(doc(fs, "groups/g1/announcements/a1"), {
        title: "Duyuru",
        body: "x",
        authorId: "ali",
        authorName: "ali",
        createdAt: new Date(),
      });
      await setDoc(doc(fs, "groups/g1/messages/m1"), {
        authorId: "ali",
        authorName: "ali",
        text: "özel",
        createdAt: new Date(),
      });
    });
    await assertFails(getDoc(doc(db(ayse), "groups/g1/announcements/a1")));
    await assertSucceeds(
      setDoc(doc(db(ayse), "follows/ayse__group:g1"), f("ayse", "group:g1")),
    );
    await assertSucceeds(getDoc(doc(db(ayse), "groups/g1/announcements/a1")));
    await assertFails(getDoc(doc(db(ayse), "groups/g1/messages/m1")));
  });
});

describe("onaylı katılım ve gizli topluluk", () => {
  beforeEach(async () => {
    await env.withSecurityRulesDisabled((ctx) =>
      setDoc(doc(ctx.firestore(), "groups", "gq"), {
        name: "Takım",
        type: "community",
        university: "adu",
        ownerId: "ali",
        memberCount: 1,
        joinMode: "approval",
        joinQuestions: ["Neden katılmak istiyorsun?"],
        createdAt: new Date(),
      }).then(() => setMembers(ctx.firestore(), "gq", ["ali"])),
    );
  });

  it("onaylı grupta kendini ekleyemez, istek gönderebilir", async () => {
    await assertFails(joinBatch(db(ayse), "gq", "ayse"));
    await assertSucceeds(
      setDoc(doc(db(ayse), "groups/gq/joinRequests/ayse"), {
        displayName: "ayse",
        answers: ["Yazılım ekibi için"],
        status: "pending",
        createdAt: serverTimestamp(),
      }),
    );
  });

  it("isteği sadece kurucu/yönetici onaylar", async () => {
    await env.withSecurityRulesDisabled((ctx) =>
      setDoc(doc(ctx.firestore(), "groups/gq/joinRequests/ayse"), {
        displayName: "ayse",
        answers: [],
        status: "pending",
        createdAt: new Date(),
      }),
    );
    await assertFails(
      updateDoc(doc(db(ayse), "groups/gq/joinRequests/ayse"), {
        status: "approved",
        decidedBy: "ayse",
      }),
    );
    await assertSucceeds(
      updateDoc(doc(db(ali), "groups/gq/joinRequests/ayse"), {
        status: "approved",
        decidedBy: "ali",
      }),
    );
  });

  it("gizlenen topluluğa katılınamaz", async () => {
    await env.withSecurityRulesDisabled((ctx) =>
      updateDoc(doc(ctx.firestore(), "groups", "g1"), { hidden: true }),
    );
    await assertFails(joinBatch(db(ayse), "g1", "ayse"));
  });
});

describe("tepkiler (emoji)", () => {
  beforeEach(async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "posts/r1"), {
        authorId: "ali",
        authorName: "ali",
        university: "adu",
        text: "Tepki testi",
        likedBy: [],
        commentCount: 0,
        hidden: false,
        createdAt: new Date(),
      });
    });
  });

  it("kendi tepkisini bırakır, değiştirir ve kaldırır", async () => {
    const ref = doc(db(ayse), "posts/r1");
    await assertSucceeds(
      updateDoc(ref, { likedBy: arrayUnion("ayse"), "reactions.ayse": "haha" }),
    );
    await assertSucceeds(updateDoc(ref, { "reactions.ayse": "celebrate" }));
    await assertSucceeds(
      updateDoc(ref, { likedBy: [], "reactions.ayse": deleteField() }),
    );
  });

  it("başkasının tepkisini yazamaz, listede olmayan tepki veremez", async () => {
    const ref = doc(db(ayse), "posts/r1");
    await assertFails(
      updateDoc(ref, { likedBy: arrayUnion("ali"), "reactions.ali": "love" }),
    );
    await assertFails(
      updateDoc(ref, { likedBy: arrayUnion("ayse"), "reactions.ayse": "💩" }),
    );
    // Beğenmeden tepki olmaz
    await assertFails(updateDoc(ref, { "reactions.ayse": "wow" }));
  });
});

describe("kimlik taklidi: isim kilidi", () => {
  const mod = { uid: "mod2", email: "mod2@ogr.adu.edu.tr" };
  beforeEach(async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      const fs = ctx.firestore();
      await setDoc(doc(fs, "users", "mod2"), {
        uid: "mod2",
        displayName: "Moderatör",
        email: mod.email,
        university: "adu",
        researchConsent: false,
        createdAt: new Date(),
      });
      await setDoc(doc(fs, "moderators", "mod2"), { university: "adu" });
    });
  });

  it("moderatör ismi düzeltip kilitler, öğrenci sonra değiştiremez", async () => {
    await assertSucceeds(
      updateDoc(doc(db(mod), "users/ayse"), {
        displayName: "Ayşe Gerçek",
        nameLocked: true,
      }),
    );
    await assertFails(
      updateDoc(doc(db(ayse), "users/ayse"), {
        displayName: "Armağan Aydoğan",
      }),
    );
    await assertFails(
      updateDoc(doc(db(ayse), "users/ayse"), { nameLocked: false }),
    );
  });

  it("öğrenci başkasının ismini düzeltemez", async () => {
    await assertFails(
      updateDoc(doc(db(ali), "users/ayse"), { displayName: "Sahte" }),
    );
  });
});

describe("kısıtlar (restrictions/{e-posta})", () => {
  const mod = { uid: "mod3", email: "mod3@ogr.adu.edu.tr" };
  const restriction = (over = {}) => ({
    uid: "ali",
    displayName: "ali",
    university: "adu",
    banned: true,
    nameLocked: false,
    updatedBy: "mod3",
    updatedAt: serverTimestamp(),
    ...over,
  });
  const profile = (u, name = "Yeni Hesap") => ({
    uid: u.uid,
    displayName: name,
    university: "adu",
    researchConsent: false,
    createdAt: serverTimestamp(),
  });

  beforeEach(async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      const fs = ctx.firestore();
      await setDoc(doc(fs, "users", "mod3"), {
        uid: "mod3",
        displayName: "Moderatör",
        email: mod.email,
        university: "adu",
        researchConsent: false,
        createdAt: new Date(),
      });
      await setDoc(doc(fs, "moderators", "mod3"), { university: "adu" });
    });
  });

  it("moderatör kendi üniversitesindeki öğrenciyi kısıtlar, öğrenci kısıtlayamaz", async () => {
    await assertSucceeds(
      setDoc(doc(db(mod), "restrictions", ali.email), restriction()),
    );
    await assertFails(
      setDoc(doc(db(ayse), "restrictions", ali.email), {
        ...restriction(),
        updatedBy: "ayse",
      }),
    );
  });

  it("moderatör başka üniversiteyi ve kendini kısıtlayamaz", async () => {
    await assertFails(
      setDoc(
        doc(db(mod), "restrictions", ege.email),
        restriction({ uid: "ege", university: "ege" }),
      ),
    );
    await assertFails(
      setDoc(
        doc(db(mod), "restrictions", ege.email),
        restriction({ uid: "ege" }),
      ),
    );
    await assertFails(
      setDoc(doc(db(mod), "restrictions", mod.email), restriction({ uid: "mod3" })),
    );
  });

  it("kişi kendi kısıt kaydını okur, başkasınınkini okuyamaz", async () => {
    await env.withSecurityRulesDisabled((ctx) =>
      setDoc(doc(ctx.firestore(), "restrictions", ali.email), {
        ...restriction(),
        updatedAt: new Date(),
      }),
    );
    await assertSucceeds(getDoc(doc(db(ali), "restrictions", ali.email)));
    await assertFails(getDoc(doc(db(ayse), "restrictions", ali.email)));
  });

  it("moderatör kendi kampüsündeki öğrencinin e-postasını okur, başka kampüsünkini okuyamaz", async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "users/ali/private/account"), { email: ali.email });
      await setDoc(doc(ctx.firestore(), "users/ege/private/account"), { email: ege.email });
    });
    await assertSucceeds(getDoc(doc(db(mod), "users/ali/private/account")));
    await assertFails(getDoc(doc(db(mod), "users/ege/private/account")));
  });

  it("banlı kullanıcı profilini silip yeniden açarak bandan kurtulamaz", async () => {
    await env.withSecurityRulesDisabled((ctx) =>
      setDoc(doc(ctx.firestore(), "restrictions", ali.email), {
        ...restriction(),
        updatedAt: new Date(),
      }),
    );
    await assertSucceeds(deleteDoc(doc(db(ali), "users", "ali")));
    await assertFails(setDoc(doc(db(ali), "users", "ali"), profile(ali)));
  });

  it("kilitli isim yeni profilde de geçerli", async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "restrictions", ali.email), {
        ...restriction({ banned: false, nameLocked: true, lockedName: "Ali Gerçek" }),
        updatedAt: new Date(),
      });
      await deleteDoc(doc(ctx.firestore(), "users", "ali"));
    });
    await assertFails(
      setDoc(doc(db(ali), "users", "ali"), profile(ali, "Taklit İsim")),
    );
    await assertSucceeds(
      setDoc(doc(db(ali), "users", "ali"), profile(ali, "Ali Gerçek")),
    );
  });

  it("üniversite anahtarı sadece küçük harf, rakam ve tire olabilir", async () => {
    const yeni = { uid: "yeni", email: "yeni@ogr.adu.edu.tr" };
    await assertFails(
      setDoc(doc(db(yeni, false), "users", "yeni"), {
        ...profile(yeni),
        university: "a.u",
      }),
    );
  });
});

describe("engelleme (blocks)", () => {
  const block = (by, target) => ({
    blockerId: by,
    blockedId: target,
    university: "adu",
    createdAt: serverTimestamp(),
  });
  const dmMsg = (u) => ({
    authorId: u.uid,
    authorName: u.uid,
    text: "selam",
    createdAt: serverTimestamp(),
  });

  beforeEach(async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "conversations/ali_ayse"), {
        members: ["ali", "ayse"],
        university: "adu",
        readAt: {},
        createdAt: new Date(),
        lastAt: new Date(),
      });
      await setDoc(doc(ctx.firestore(), "posts/pb"), {
        authorId: "ali",
        authorName: "ali",
        university: "adu",
        text: "merhaba",
        likedBy: [],
        commentCount: 0,
        hidden: false,
        createdAt: new Date(),
      });
    });
  });

  it("sadece kendi adına engeller, kendini engelleyemez", async () => {
    await assertSucceeds(setDoc(doc(db(ali), "blocks/ali__ayse"), block("ali", "ayse")));
    await assertFails(setDoc(doc(db(ayse), "blocks/ali__ege"), block("ali", "ege")));
    await assertFails(setDoc(doc(db(ali), "blocks/ali__ali"), block("ali", "ali")));
  });

  it("iki taraf kaydı okur, üçüncü kişi okuyamaz; sadece engelleyen kaldırır", async () => {
    await env.withSecurityRulesDisabled((ctx) =>
      setDoc(doc(ctx.firestore(), "blocks/ali__ayse"), {
        ...block("ali", "ayse"),
        createdAt: new Date(),
      }),
    );
    await assertSucceeds(getDoc(doc(db(ayse), "blocks/ali__ayse")));
    await assertFails(getDoc(doc(db(ege), "blocks/ali__ayse")));
    await assertFails(deleteDoc(doc(db(ayse), "blocks/ali__ayse")));
    await assertSucceeds(deleteDoc(doc(db(ali), "blocks/ali__ayse")));
  });

  it("engel varsa iki yönde de DM, yorum ve takip kapanır", async () => {
    await assertSucceeds(
      addDoc(collection(db(ayse), "conversations/ali_ayse/messages"), dmMsg(ayse)),
    );
    await env.withSecurityRulesDisabled((ctx) =>
      setDoc(doc(ctx.firestore(), "blocks/ali__ayse"), {
        ...block("ali", "ayse"),
        createdAt: new Date(),
      }),
    );
    // Engellenen yazamaz
    await assertFails(
      addDoc(collection(db(ayse), "conversations/ali_ayse/messages"), dmMsg(ayse)),
    );
    // Engelleyen de yazamaz
    await assertFails(
      addDoc(collection(db(ali), "conversations/ali_ayse/messages"), dmMsg(ali)),
    );
    await assertFails(
      setDoc(doc(db(ayse), "posts/pb/comments/c1"), {
        authorId: "ayse",
        authorName: "ayse",
        text: "selam",
        hidden: false,
        createdAt: serverTimestamp(),
      }),
    );
    await assertFails(
      setDoc(doc(db(ayse), "follows/ayse__ali"), {
        followerId: "ayse",
        targetId: "ali",
        university: "adu",
        createdAt: serverTimestamp(),
      }),
    );
  });
});

describe("arama anahtarları (searchKeys)", () => {
  it("öğrenci adını ve arama anahtarlarını birlikte günceller", async () => {
    await assertSucceeds(
      updateDoc(doc(db(ali), "users/ali"), {
        displayName: "Ali Veli",
        searchKeys: ["a", "al", "ali", "v", "ve", "vel", "veli"],
      }),
    );
  });

  it("aşırı uzun anahtar listesi reddedilir", async () => {
    await assertFails(
      updateDoc(doc(db(ali), "users/ali"), {
        searchKeys: Array.from({ length: 200 }, (_, i) => `k${i}`),
      }),
    );
  });
});
