import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  collectionGroup,
  deleteDoc,
  deleteField,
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
import { firestore } from "@/lib/firebase/client";
import { logResearchEvent } from "@/lib/research";
import type {
  Channel,
  Group,
  GroupType,
  Message,
  UserProfile,
} from "@/lib/types";

export function toGroup(snap: QueryDocumentSnapshot<DocumentData>): Group {
  return { id: snap.id, ...(snap.data() as Omit<Group, "id">) };
}

export function toMessage(snap: QueryDocumentSnapshot<DocumentData>): Message {
  return { id: snap.id, ...(snap.data() as Omit<Message, "id">) };
}

/* ---------------- Üyelik: groups/{groupId}/members/{uid} ---------------- */

export const memberRef = (groupId: string, uid: string) =>
  doc(firestore(), "groups", groupId, "members", uid);

/** Kullanıcının üyelikleri (tüm gruplardaki members belgeleri). */
export function myMembershipsQuery(profile: UserProfile) {
  return query(
    collectionGroup(firestore(), "members"),
    where("uid", "==", profile.uid),
  );
}

/** Bir grubun üyeleri (katılma sırasına göre). */
export function membersQuery(groupId: string) {
  return query(
    collection(firestore(), "groups", groupId, "members"),
    orderBy("joinedAt", "asc"),
    limit(1000),
  );
}

const memberDoc = (profile: UserProfile) => ({
  uid: profile.uid,
  university: profile.university,
  joinedAt: serverTimestamp(),
});

/** Aynı üniversitedeki en yeni gruplar (keşfet). */
export function discoverGroupsQuery(profile: UserProfile) {
  return query(
    collection(firestore(), "groups"),
    where("university", "==", profile.university),
    orderBy("createdAt", "desc"),
    limit(50),
  );
}

export function messagesQuery(groupId: string) {
  return query(
    collection(firestore(), "groups", groupId, "messages"),
    orderBy("createdAt", "desc"),
    limit(200),
  );
}

export async function createGroup(
  profile: UserProfile,
  name: string,
  type: GroupType,
) {
  // Grup ve kurucunun üyelik belgesi tek atomik işlemde yazılır (kurallar ikisini birlikte ister).
  const ref = doc(collection(firestore(), "groups"));
  const batch = writeBatch(firestore());
  batch.set(ref, {
    name: name.trim(),
    type,
    university: profile.university,
    ownerId: profile.uid,
    memberCount: 1,
    createdAt: serverTimestamp(),
  });
  batch.set(memberRef(ref.id, profile.uid), memberDoc(profile));
  await batch.commit();
  void logResearchEvent(
    profile.uid,
    profile.researchConsent,
    "group_created",
    ref.id,
  );
  return ref.id;
}

export async function joinGroup(profile: UserProfile, groupId: string) {
  // Çift tıklama / eşzamanlı istekte "zaten üye" durumu kurallarda reddedilir; önce kontrol et.
  if ((await getDoc(memberRef(groupId, profile.uid))).exists()) return;
  // Üyelik belgesi ve üye sayacı aynı işlemde (kurallar sayacı gerçek üyelikle doğrular).
  const batch = writeBatch(firestore());
  batch.set(memberRef(groupId, profile.uid), memberDoc(profile));
  batch.update(doc(firestore(), "groups", groupId), {
    memberCount: increment(1),
    lastMemberId: profile.uid,
  });
  await batch.commit();
  void logResearchEvent(
    profile.uid,
    profile.researchConsent,
    "group_joined",
    groupId,
  );
}

/** Üyelik belgesini siler, sayacı azaltır ve kişiyi yöneticilikten düşürür (tek işlem). */
async function dropMember(groupId: string, uid: string) {
  const batch = writeBatch(firestore());
  batch.delete(memberRef(groupId, uid));
  batch.update(doc(firestore(), "groups", groupId), {
    memberCount: increment(-1),
    lastMemberId: uid,
    adminIds: arrayRemove(uid),
  });
  await batch.commit();
}

export async function leaveGroup(profile: UserProfile, groupId: string) {
  await dropMember(groupId, profile.uid);
}

/* ---------------- Grup yönetimi (kurucu) ---------------- */

export const isGroupAdmin = (group: Group, uid: string) =>
  group.ownerId === uid || (group.adminIds ?? []).includes(uid);

export async function setGroupAdmin(groupId: string, uid: string, on: boolean) {
  await updateDoc(doc(firestore(), "groups", groupId), {
    adminIds: on ? arrayUnion(uid) : arrayRemove(uid),
  });
}

export async function removeMember(groupId: string, uid: string) {
  await dropMember(groupId, uid);
}

export async function renameGroup(groupId: string, name: string) {
  await updateDoc(doc(firestore(), "groups", groupId), {
    name: name.trim().slice(0, 80),
  });
}

/* ---------------- Kanallar (alt gruplar) ---------------- */

export function toChannel(snap: QueryDocumentSnapshot<DocumentData>): Channel {
  return { id: snap.id, ...(snap.data() as Omit<Channel, "id">) };
}

export const channelsQuery = (groupId: string) =>
  query(
    collection(firestore(), "groups", groupId, "channels"),
    orderBy("createdAt", "asc"),
  );

export async function createChannel(
  profile: UserProfile,
  groupId: string,
  name: string,
  adminOnly: boolean,
  description = "",
) {
  const d = description.trim().slice(0, 200);
  const ref = await addDoc(
    collection(firestore(), "groups", groupId, "channels"),
    {
      name: name.trim().slice(0, 40),
      adminOnly,
      ...(d ? { description: d } : {}),
      createdBy: profile.uid,
      createdAt: serverTimestamp(),
    },
  );
  return ref.id;
}

export async function updateChannel(
  groupId: string,
  channelId: string,
  name: string,
  adminOnly: boolean,
  description = "",
) {
  const d = description.trim().slice(0, 200);
  await updateDoc(doc(firestore(), "groups", groupId, "channels", channelId), {
    name: name.trim().slice(0, 40),
    adminOnly,
    description: d || deleteField(),
  });
}

export async function deleteChannel(groupId: string, channelId: string) {
  await deleteDoc(doc(firestore(), "groups", groupId, "channels", channelId));
}

/** Kanal ya da ana sohbet mesajları (channelId yoksa "Genel"). */
export function channelMessagesQuery(
  groupId: string,
  channelId: string | null,
) {
  return query(
    channelId
      ? collection(
          firestore(),
          "groups",
          groupId,
          "channels",
          channelId,
          "messages",
        )
      : collection(firestore(), "groups", groupId, "messages"),
    orderBy("createdAt", "desc"),
    limit(200),
  );
}

export async function deleteMessage(
  groupId: string,
  channelId: string | null,
  messageId: string,
) {
  await deleteDoc(
    channelId
      ? doc(
          firestore(),
          "groups",
          groupId,
          "channels",
          channelId,
          "messages",
          messageId,
        )
      : doc(firestore(), "groups", groupId, "messages", messageId),
  );
}

export async function sendMessage(
  profile: UserProfile,
  groupId: string,
  text: string,
  channelId: string | null = null,
) {
  const clean = text.trim();
  if (!clean) return;
  await addDoc(
    channelId
      ? collection(
          firestore(),
          "groups",
          groupId,
          "channels",
          channelId,
          "messages",
        )
      : collection(firestore(), "groups", groupId, "messages"),
    {
      text: clean.slice(0, 4000),
      authorId: profile.uid,
      authorName: profile.displayName,
      createdAt: serverTimestamp(),
    },
  );
  void logResearchEvent(
    profile.uid,
    profile.researchConsent,
    "message_sent",
    groupId,
  );
}

/* ---------------- Topluluk / kanal fotoğrafı ve açıklaması ---------------- */

/**
 * Fotoğrafı kare kırpıp yükler, dosya adını döner. Yapay zeka onaylayınca
 * Cloud Functions ilgili belgeye photoURL yazar (photoFile ile eşleşir).
 */
export async function uploadGroupPhoto(
  groupId: string,
  channelId: string | null,
  file: File,
) {
  const { toSquareJpeg } = await import("@/lib/avatar");
  const { ref, uploadBytes } = await import("firebase/storage");
  const { storage } = await import("@/lib/firebase/client");
  const blob = await toSquareJpeg(file);
  const name = `${Date.now()}.jpg`;
  const path = channelId
    ? `group-photos/${groupId}/channels/${channelId}/${name}`
    : `group-photos/${groupId}/${name}`;
  await uploadBytes(ref(storage(), path), blob, {
    contentType: "image/jpeg",
    cacheControl: "public, max-age=31536000",
  });
  return name;
}

export async function removeGroupPhoto(
  groupId: string,
  channelId: string | null,
) {
  await updateDoc(
    channelId
      ? doc(firestore(), "groups", groupId, "channels", channelId)
      : doc(firestore(), "groups", groupId),
    { photoURL: deleteField() },
  );
}

export async function setGroupDescription(
  groupId: string,
  description: string,
) {
  const d = description.trim().slice(0, 300);
  await updateDoc(doc(firestore(), "groups", groupId), {
    description: d || deleteField(),
  });
}

/* ---------------- Onaylı katılım, davet ve silme ---------------- */

export async function setJoinSettings(
  groupId: string,
  mode: "open" | "approval",
  questions: string[],
) {
  await updateDoc(doc(firestore(), "groups", groupId), {
    joinMode: mode,
    joinQuestions: questions
      .map((q) => q.trim().slice(0, 200))
      .filter(Boolean)
      .slice(0, 5),
  });
}

export const joinRequestRef = (groupId: string, uid: string) =>
  doc(firestore(), "groups", groupId, "joinRequests", uid);

export const joinRequestsQuery = (groupId: string) =>
  query(
    collection(firestore(), "groups", groupId, "joinRequests"),
    orderBy("createdAt", "asc"),
  );

export async function sendJoinRequest(
  profile: UserProfile,
  groupId: string,
  answers: string[],
) {
  await setDoc(joinRequestRef(groupId, profile.uid), {
    displayName: profile.displayName,
    answers: answers.map((a) => a.trim().slice(0, 500)).slice(0, 5),
    status: "pending",
    createdAt: serverTimestamp(),
  });
}

export async function cancelJoinRequest(groupId: string, uid: string) {
  await deleteDoc(joinRequestRef(groupId, uid));
}

/** Kurucu/yönetici kararı. Onayda kişiyi gruba Cloud Functions ekler. */
export async function decideJoin(
  groupId: string,
  uid: string,
  status: "approved" | "rejected",
  me: string,
) {
  await updateDoc(joinRequestRef(groupId, uid), { status, decidedBy: me });
}

/** Grubu kalıcı olarak siler (kurucu). Mesajlar, kanallar, dosyalar Cloud Functions ile temizlenir. */
export async function deleteGroup(groupId: string) {
  await deleteDoc(doc(firestore(), "groups", groupId));
}

export const groupInviteUrl = (groupId: string) =>
  typeof window === "undefined"
    ? `/groups/${groupId}`
    : `${window.location.origin}/groups/${groupId}`;
