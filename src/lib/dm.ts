"use client";

import { useEffect, useState } from "react";
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from "firebase/firestore";
import { firestore } from "@/lib/firebase/client";
import { logResearchEvent } from "@/lib/research";
import type { UserProfile } from "@/lib/types";

/** conversations/{a_b}: iki kişilik özel konuşma */
export interface Conversation {
  id: string;
  members: [string, string];
  university: string;
  lastAt?: Timestamp;
  lastText?: string;
  lastSender?: string;
  readAt: Record<string, Timestamp>;
}

export interface DirectMessage {
  id: string;
  authorId: string;
  authorName: string;
  text: string;
  createdAt?: Timestamp;
}

export const conversationId = (a: string, b: string) => [a, b].sort().join("_");
export const otherMember = (c: Conversation, me: string) =>
  c.members[0] === me ? c.members[1] : c.members[0];

export function isUnread(c: Conversation, me: string) {
  if (!c.lastSender || c.lastSender === me || !c.lastAt) return false;
  const seen = c.readAt?.[me];
  return !seen || seen.toMillis() < c.lastAt.toMillis();
}

/** Konuşmayı açar (yoksa oluşturur) ve kimliğini döner. */
export async function openConversation(me: UserProfile, otherUid: string) {
  const id = conversationId(me.uid, otherUid);
  const ref = doc(firestore(), "conversations", id);
  let exists = false;
  try {
    exists = (await getDoc(ref)).exists();
  } catch {
    // Belge yoksa kurallar okumayı reddeder; bu "yok" demektir.
  }
  if (!exists) {
    await setDoc(ref, {
      members: [me.uid, otherUid].sort(),
      university: me.university,
      readAt: {},
      createdAt: serverTimestamp(),
      lastAt: serverTimestamp(),
    });
  }
  return id;
}

export async function sendDirectMessage(
  me: UserProfile,
  convId: string,
  text: string,
) {
  const clean = text.trim().slice(0, 4000);
  if (!clean) return;
  const db = firestore();
  const batch = writeBatch(db);
  batch.set(doc(collection(db, "conversations", convId, "messages")), {
    authorId: me.uid,
    authorName: me.displayName,
    text: clean,
    createdAt: serverTimestamp(),
  });
  batch.update(doc(db, "conversations", convId), {
    lastAt: serverTimestamp(),
    lastText: clean.replace(/\s+/g, " ").slice(0, 200),
    lastSender: me.uid,
    [`readAt.${me.uid}`]: serverTimestamp(),
  });
  await batch.commit();
  void logResearchEvent(me.uid, me.researchConsent, "message_sent");
}

export async function markConversationRead(me: string, convId: string) {
  await updateDoc(doc(firestore(), "conversations", convId), {
    [`readAt.${me}`]: serverTimestamp(),
  });
}

/** Kişinin konuşmaları (en yeni üstte), gerçek zamanlı. */
export function useConversations(uid: string | undefined) {
  const [items, setItems] = useState<Conversation[] | null>(null);
  useEffect(() => {
    if (!uid) return;
    return onSnapshot(
      query(
        collection(firestore(), "conversations"),
        where("members", "array-contains", uid),
        orderBy("lastAt", "desc"),
        limit(50),
      ),
      (s) =>
        setItems(
          s.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<Conversation, "id">),
          })),
        ),
      () => setItems([]),
    );
  }, [uid]);
  return items;
}

export const directMessagesQuery = (convId: string) =>
  query(
    collection(firestore(), "conversations", convId, "messages"),
    orderBy("createdAt", "desc"),
    limit(200),
  );
