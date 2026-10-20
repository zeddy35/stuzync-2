import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  limit,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
  type DocumentData,
  type QueryDocumentSnapshot,
} from "firebase/firestore";
import { firestore } from "@/lib/firebase/client";
import { logResearchEvent } from "@/lib/research";
import type { Announcement, CampusEvent, UserProfile } from "@/lib/types";

/* ---------------------------- Duyurular ---------------------------- */

/** groupId alanı belgede saklanmaz; yoldan (parent) okunur. */
export function toAnnouncement(
  snap: QueryDocumentSnapshot<DocumentData>,
): Announcement {
  return {
    id: snap.id,
    groupId: snap.ref.parent.parent!.id,
    ...(snap.data() as Omit<Announcement, "id" | "groupId">),
  };
}

export function announcementsQuery(groupId: string, max = 50) {
  return query(
    collection(firestore(), "groups", groupId, "announcements"),
    orderBy("createdAt", "desc"),
    limit(max),
  );
}

export async function createAnnouncement(
  profile: UserProfile,
  groupId: string,
  title: string,
  body: string,
) {
  await addDoc(collection(firestore(), "groups", groupId, "announcements"), {
    title: title.trim(),
    body: body.trim(),
    authorId: profile.uid,
    authorName: profile.displayName,
    createdAt: serverTimestamp(),
  });
}

export async function deleteAnnouncement(groupId: string, id: string) {
  await deleteDoc(doc(firestore(), "groups", groupId, "announcements", id));
}

/** Duyuru akışı görüntülendiğinde (sayfa/sekme başına bir kez) ölçüm olayı. */
export function logAnnouncementsViewed(profile: UserProfile, groupId?: string) {
  void logResearchEvent(
    profile.uid,
    profile.researchConsent,
    "announcement_viewed",
    groupId,
  );
}

/* ---------------------------- Etkinlikler ---------------------------- */

export function toCampusEvent(
  snap: QueryDocumentSnapshot<DocumentData>,
): CampusEvent {
  return {
    id: snap.id,
    groupId: snap.ref.parent.parent!.id,
    ...(snap.data() as Omit<CampusEvent, "id" | "groupId">),
  };
}

/** Bugünden itibaren yaklaşan etkinlikler (en yakın önce). */
export function upcomingEventsQuery(groupId: string, max = 50) {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  return query(
    collection(firestore(), "groups", groupId, "events"),
    where("startsAt", ">=", Timestamp.fromDate(startOfToday)),
    orderBy("startsAt", "asc"),
    limit(max),
  );
}

export async function createCampusEvent(
  profile: UserProfile,
  groupId: string,
  data: {
    title: string;
    description: string;
    location: string;
    startsAt: Date;
  },
) {
  await addDoc(collection(firestore(), "groups", groupId, "events"), {
    title: data.title.trim(),
    description: data.description.trim(),
    location: data.location.trim(),
    startsAt: Timestamp.fromDate(data.startsAt),
    createdBy: profile.uid,
    attendeeIds: [],
    createdAt: serverTimestamp(),
  });
}

export async function setAttendance(
  profile: UserProfile,
  event: CampusEvent,
  going: boolean,
) {
  // Durum zaten istenen gibiyse yazma (kurallar değişmeyen güncellemeyi reddeder).
  if (event.attendeeIds.includes(profile.uid) === going) return;
  await updateDoc(
    doc(firestore(), "groups", event.groupId, "events", event.id),
    {
      attendeeIds: going ? arrayUnion(profile.uid) : arrayRemove(profile.uid),
    },
  );
  if (going) {
    void logResearchEvent(
      profile.uid,
      profile.researchConsent,
      "event_rsvp",
      event.groupId,
    );
  }
}

export async function deleteCampusEvent(event: CampusEvent) {
  await deleteDoc(
    doc(firestore(), "groups", event.groupId, "events", event.id),
  );
}
