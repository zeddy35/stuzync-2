import {
  deleteUser,
  EmailAuthProvider,
  reauthenticateWithCredential,
} from "firebase/auth";
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  where,
} from "firebase/firestore";
import { firebaseAuth, firestore } from "@/lib/firebase/client";
import type { UserProfile } from "@/lib/types";

/**
 * KVKK kapsamında hesap silme.
 * 1) Şifreyle yeniden doğrulama (Firebase hassas işlemler için şart koşar)
 * 2) Kullanıcının akış gönderileri silinir
 * 3) Profil belgesi silinir
 * 4) Firebase Authentication hesabı silinir
 * Grup mesajları ve dosyaları, grubun ortak geçmişi olduğu için silinmez.
 */
export async function deleteAccount(profile: UserProfile, password: string) {
  const user = firebaseAuth().currentUser;
  if (!user?.email) throw new Error("not-signed-in");

  await reauthenticateWithCredential(
    user,
    EmailAuthProvider.credential(user.email, password),
  );

  const db = firestore();
  const posts = await getDocs(
    query(
      collection(db, "posts"),
      where("university", "==", profile.university),
      where("authorId", "==", profile.uid),
    ),
  );
  await Promise.all(posts.docs.map((d) => deleteDoc(d.ref)));

  await deleteDoc(doc(db, "users", profile.uid));
  await deleteUser(user);
}
