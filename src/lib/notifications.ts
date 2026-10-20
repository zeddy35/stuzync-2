"use client";

import { useEffect, useState } from "react";
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  updateDoc,
  writeBatch,
  type Timestamp,
} from "firebase/firestore";
import { firestore } from "@/lib/firebase/client";

export type NotificationType =
  | "like"
  | "comment"
  | "announcement"
  | "event"
  | "group_admin"
  | "dm"
  | "mention"
  | "reply"
  | "follow"
  | "join_request"
  | "join_approved"
  | "join_rejected";

export interface AppNotification {
  id: string;
  type: NotificationType;
  actorId: string;
  actorName: string;
  groupName?: string;
  link: string;
  text: string;
  read: boolean;
  createdAt?: Timestamp;
}

const ref = (uid: string) =>
  collection(firestore(), "users", uid, "notifications");

/** Son 30 bildirim (gerçek zamanlı) ve okunmamış sayısı. */
export function useNotifications(uid: string | undefined) {
  const [items, setItems] = useState<AppNotification[] | null>(null);
  useEffect(() => {
    if (!uid) return;
    return onSnapshot(
      query(ref(uid), orderBy("createdAt", "desc"), limit(30)),
      (s) =>
        setItems(
          s.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<AppNotification, "id">),
          })),
        ),
      () => setItems([]),
    );
  }, [uid]);
  const unread = items?.filter((n) => !n.read).length ?? 0;
  return { items, unread };
}

export async function markRead(uid: string, id: string) {
  await updateDoc(doc(ref(uid), id), { read: true });
}

export async function markAllRead(uid: string, items: AppNotification[]) {
  const unread = items.filter((n) => !n.read);
  if (!unread.length) return;
  const b = writeBatch(firestore());
  for (const n of unread) b.update(doc(ref(uid), n.id), { read: true });
  await b.commit();
}

export async function removeNotification(uid: string, id: string) {
  await deleteDoc(doc(ref(uid), id));
}
