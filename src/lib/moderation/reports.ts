import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type QueryDocumentSnapshot,
} from "firebase/firestore";
import { FirebaseError } from "firebase/app";
import { deleteObject, ref } from "firebase/storage";
import { firestore, storage } from "@/lib/firebase/client";
import {
  targetFromProfile,
  updateRestriction,
} from "@/lib/moderation/restrictions";
import type {
  Report,
  ReportReason,
  ReportTargetType,
  Restriction,
  UserProfile,
} from "@/lib/types";

export interface ReportTarget {
  type: ReportTargetType;
  /** Firestore yolu, ör. "posts/abc" */
  path: string;
  authorId: string;
}

const keyOf = (path: string) => path.replace(/\//g, "~");

export function toReport(snap: QueryDocumentSnapshot<DocumentData>): Report {
  return { id: snap.id, ...(snap.data() as Omit<Report, "id">) };
}

/**
 * Bildirim gönderir. Aynı kişi aynı içeriği ikinci kez bildirirse "already" döner
 * (belge kimliği bildiren + hedef olduğu için kurallar ikinci create'i reddeder).
 */
export async function submitReport(
  profile: UserProfile,
  target: ReportTarget,
  reason: ReportReason,
  note: string,
): Promise<"sent" | "already"> {
  const targetKey = keyOf(target.path);
  const ref = doc(firestore(), "reports", `${profile.uid}__${targetKey}`);
  try {
    await setDoc(ref, {
      reporterId: profile.uid,
      university: profile.university,
      targetType: target.type,
      targetPath: target.path,
      targetKey,
      targetAuthorId: target.authorId,
      reason,
      note: note.trim().slice(0, 500),
      status: "open",
      source: "user",
      createdAt: serverTimestamp(),
    });
    return "sent";
  } catch (err) {
    // Belge zaten varsa yazma bir "update" sayılır ve kurallarca reddedilir.
    // (Öğrenciler bildirimleri okuyamadığı için önceden kontrol edemiyoruz.)
    if (
      err instanceof FirebaseError &&
      err.code === "permission-denied" &&
      !profile.banned
    ) {
      return "already";
    }
    throw err;
  }
}

/* -------------------- Moderatör işlemleri -------------------- */

export function openReportsQuery(university: string) {
  return query(
    collection(firestore(), "reports"),
    where("university", "==", university),
    where("status", "==", "open"),
    orderBy("createdAt", "desc"),
    limit(100),
  );
}


export async function isModerator(uid: string): Promise<boolean> {
  try {
    return (await getDoc(doc(firestore(), "moderators", uid))).exists();
  } catch {
    return false;
  }
}

export async function loadTarget(path: string): Promise<DocumentData | null> {
  try {
    const snap = await getDoc(doc(firestore(), path));
    return snap.exists() ? snap.data() : null;
  } catch {
    return null;
  }
}

/** Aynı hedefe ait tüm açık bildirimleri tek kararla kapatır. */
export async function resolveReports(
  reports: Report[],
  moderatorUid: string,
  status: "resolved" | "dismissed",
  resolution: string,
) {
  await Promise.all(
    reports.map((r) =>
      updateDoc(doc(firestore(), "reports", r.id), {
        status,
        resolution,
        resolvedBy: moderatorUid,
        resolvedAt: serverTimestamp(),
      }),
    ),
  );
}

export async function hideContent(path: string) {
  await updateDoc(doc(firestore(), path), { hidden: true });
}

/** İçeriği siler. Dosyaysa önce Storage'daki asıl dosyayı da siler. */
export async function removeContent(
  path: string,
  target?: DocumentData | null,
) {
  if (typeof target?.storagePath === "string") {
    await deleteObject(ref(storage(), target.storagePath)).catch((err) => {
      if (err?.code !== "storage/object-not-found") throw err;
    });
  }
  // Yorumsa gönderideki yorum sayacı da aynı işlemde azalır (kurallar bunu doğrular).
  const comment = /^posts\/([^/]+)\/comments\/([^/]+)$/.exec(path);
  if (comment) {
    const [, postId, commentId] = comment;
    const post = await getDoc(doc(firestore(), "posts", postId));
    const batch = writeBatch(firestore());
    batch.delete(doc(firestore(), path));
    if ((post.data()?.commentCount ?? 0) > 0)
      batch.update(post.ref, {
        commentCount: increment(-1),
        lastCommentId: commentId,
      });
    await batch.commit();
    return;
  }
  await deleteDoc(doc(firestore(), path));
}

/** Moderatör: öğrenciyi kısıtlar / kısıtı kaldırır (restrictions/{e-posta} + profil görüntüsü). */
export async function setBanned(me: string, uid: string, banned: boolean) {
  const snap = await getDoc(doc(firestore(), "users", uid));
  if (!snap.exists()) throw new Error("user-not-found");
  const target = await targetFromProfile(snap.data() as UserProfile);
  await updateRestriction(me, target, { banned });
}

/** Kısıtlılar listesinden kaldırma: profil silinmiş olsa bile kısıt kaydı güncellenir. */
export async function liftBan(me: string, r: Restriction & { email: string }) {
  const exists = (await getDoc(doc(firestore(), "users", r.uid))).exists();
  await updateRestriction(
    me,
    {
      uid: r.uid,
      email: r.email,
      university: r.university,
      displayName: r.displayName,
    },
    { banned: false },
    exists,
  );
}

/** Sadece gönderi ve yorumlar "gizlenebilir"; diğerleri silinir. */
export const canHide = (type: ReportTargetType) =>
  type === "post" || type === "comment" || type === "group";

/** Moderatör: gizlenen topluluğu geri açar (yapay zeka yanıldıysa). */
export async function unhideContent(path: string) {
  await updateDoc(doc(firestore(), path), { hidden: false });
}

/** Moderatör/yönetici: kimlik taklidi yapan hesabın adını düzeltir ve kilitler. */
export async function fixUserName(
  me: string,
  user: UserProfile,
  displayName: string,
  locked = true,
) {
  const target = await targetFromProfile(user);
  await updateRestriction(me, target, {
    nameLocked: locked,
    lockedName: displayName.trim(),
  });
}
