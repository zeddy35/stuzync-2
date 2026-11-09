import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  deleteField,
  doc,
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
import { firestore } from "@/lib/firebase/client";
import type { Mention } from "@/lib/mentions";
import { logResearchEvent } from "@/lib/research";
import type {
  Comment,
  Post,
  PostAttachment,
  ReactionType,
  UserProfile,
} from "@/lib/types";

export const POST_MAX = 2000;
export const COMMENT_MAX = 1000;

export function toPost(snap: QueryDocumentSnapshot<DocumentData>): Post {
  return { id: snap.id, ...(snap.data() as Omit<Post, "id">) };
}

export function toComment(snap: QueryDocumentSnapshot<DocumentData>): Comment {
  return { id: snap.id, ...(snap.data() as Omit<Comment, "id">) };
}

/** Üniversitedeki en yeni gönderiler. Kural gereği üniversite filtresi zorunlu. */
export function feedQuery(profile: UserProfile, max = 50) {
  return query(
    collection(firestore(), "posts"),
    where("university", "==", profile.university),
    // Kural gereği: gizlenmiş gönderiler listede yer alamaz.
    where("hidden", "==", false),
    orderBy("createdAt", "desc"),
    limit(max),
  );
}

/** Akışta bir seferde yüklenen gönderi sayısı (sonsuz kaydırma sayfası) */
export const FEED_PAGE = 20;

/** Sabitlenmiş gönderiler (hoş geldin postu vb.). pinned alanı sadece konsoldan verilir. */
export function pinnedQuery(profile: UserProfile) {
  return query(
    collection(firestore(), "posts"),
    where("university", "==", profile.university),
    where("hidden", "==", false),
    where("pinned", "==", true),
    limit(3),
  );
}

/** Kullanıcının kendi gönderisi var mı? (başlangıç kartı için) */
export function myFirstPostQuery(profile: UserProfile) {
  return query(
    collection(firestore(), "posts"),
    where("university", "==", profile.university),
    where("authorId", "==", profile.uid),
    limit(1),
  );
}

export function commentsQuery(postId: string) {
  return query(
    collection(firestore(), "posts", postId, "comments"),
    where("hidden", "==", false),
    orderBy("createdAt", "asc"),
  );
}

/** Gönderi kimliğini önceden üretir (ekler bu kimliğin klasörüne yüklenir). */
export const newPostId = () => doc(collection(firestore(), "posts")).id;

export const OFFICIAL_NAME = "StuZync";

export async function createPost(
  profile: UserProfile,
  text: string,
  attachments: PostAttachment[] = [],
  postId: string = newPostId(),
  asOfficial = false,
  mentions: Mention[] = [],
) {
  await setDoc(doc(firestore(), "posts", postId), {
    authorId: profile.uid,
    authorName: asOfficial ? OFFICIAL_NAME : profile.displayName,
    university: profile.university,
    text: text.trim().slice(0, POST_MAX),
    likedBy: [],
    commentCount: 0,
    hidden: false,
    ...(attachments.length ? { attachments } : {}),
    ...(asOfficial ? { asOfficial: true } : {}),
    ...(mentions.length ? { mentions: mentions.slice(0, 10) } : {}),
    createdAt: serverTimestamp(),
  });
  void logResearchEvent(profile.uid, profile.researchConsent, "post_created");
}

/** Yönetici: kendi gönderisini resmi StuZync hesabına taşır / geri alır. */
export async function setPostOfficial(
  profile: UserProfile,
  postId: string,
  on: boolean,
) {
  await updateDoc(doc(firestore(), "posts", postId), {
    asOfficial: on,
    authorName: on ? OFFICIAL_NAME : profile.displayName,
  });
}

export async function toggleLike(profile: UserProfile, post: Post) {
  await setReaction(
    profile,
    post,
    post.likedBy.includes(profile.uid) ? null : "love",
  );
}

/** Tepki bırakır, değiştirir ya da (null) kaldırır. Beğeni sayısı likedBy'dan gelir. */
export async function setReaction(
  profile: UserProfile,
  post: Post,
  type: ReactionType | null,
) {
  const had = post.likedBy.includes(profile.uid);
  await updateDoc(doc(firestore(), "posts", post.id), {
    likedBy: type ? arrayUnion(profile.uid) : arrayRemove(profile.uid),
    [`reactions.${profile.uid}`]: type ?? deleteField(),
  });
  if (type && !had)
    void logResearchEvent(profile.uid, profile.researchConsent, "post_liked");
}

/** Tepki özeti: en çok kullanılan emojiler (eski beğeniler ❤️ sayılır). */
export function reactionSummary(post: Post) {
  const counts = new Map<ReactionType, number>();
  for (const uid of post.likedBy) {
    const r = post.reactions?.[uid] ?? "love";
    counts.set(r, (counts.get(r) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([r]) => r);
}

/** Kendi gönderisinin metnini düzenler. Yapay zeka denetimi yeni metni tekrar tarar. */
export async function editPost(postId: string, text: string) {
  await updateDoc(doc(firestore(), "posts", postId), {
    text: text.trim().slice(0, POST_MAX),
    editedAt: serverTimestamp(),
  });
}

export async function deletePost(postId: string) {
  await deleteDoc(doc(firestore(), "posts", postId));
}

/** Yorumu ve gönderideki yorum sayacını tek atomik işlemde yazar. */
export async function addComment(
  profile: UserProfile,
  postId: string,
  text: string,
  mentions: Mention[] = [],
  replyTo: { id: string; authorId: string; authorName: string } | null = null,
) {
  const batch = writeBatch(firestore());
  const ref = doc(collection(firestore(), "posts", postId, "comments"));
  batch.set(ref, {
    authorId: profile.uid,
    authorName: profile.displayName,
    text: text.trim().slice(0, COMMENT_MAX),
    hidden: false,
    ...(mentions.length ? { mentions: mentions.slice(0, 10) } : {}),
    ...(replyTo ? { replyTo } : {}),
    createdAt: serverTimestamp(),
  });
  batch.update(doc(firestore(), "posts", postId), {
    commentCount: increment(1),
    lastCommentId: ref.id,
  });
  await batch.commit();
  void logResearchEvent(
    profile.uid,
    profile.researchConsent,
    "comment_created",
  );
}

export async function deleteComment(post: Post, commentId: string) {
  const batch = writeBatch(firestore());
  batch.delete(doc(firestore(), "posts", post.id, "comments", commentId));
  // Sayaç bir şekilde 0'a düştüyse negatife inmesin (kurallar da >= 0 ister).
  if (post.commentCount > 0) {
    batch.update(doc(firestore(), "posts", post.id), {
      commentCount: increment(-1),
      lastCommentId: commentId,
    });
  }
  await batch.commit();
}
