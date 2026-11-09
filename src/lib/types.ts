import type { Timestamp } from "firebase/firestore";

/** users/{uid} */
export interface UserProfile {
  uid: string;
  displayName: string;
  /**
   * Eski kayıtlarda profilde duruyordu; artık users/{uid}/private/account belgesinde.
   * Geçiş betiği (scripts/migrate-v2-1.mjs) profildeki alanı siler.
   */
  email?: string;
  /** E-posta alan adından türetilen üniversite anahtarı, ör. "adu" */
  university: string;
  department?: string;
  classYear?: number;
  /** Pilot çalışmasında anonim kullanım verisinin kullanılmasına onay */
  researchConsent: boolean;
  /** Moderatörlerce kısıtlandıysa true: içerik üretemez */
  banned?: boolean;
  /** Moderatör kimlik taklidi nedeniyle ismi düzeltip kilitlediyse true */
  nameLocked?: boolean;
  /** Yapay zeka onayından sonra Cloud Functions yazar; öğrenci sadece kaldırabilir */
  photoURL?: string;
  /** Son yüklenen fotoğrafın tarama sonucu (Cloud Functions yazar) */
  photoStatus?: "approved" | "rejected" | "error";
  photoFile?: string;
  /** Ad önekleri (arama ve @etiketleme için), bkz. lib/search-keys.ts */
  searchKeys?: string[];
  /** Adın altındaki tek satır, ör. "TEKNOFEST Kulübü ADÜ Başkanı" */
  headline?: string;
  /** "StuZync ekibi" rozeti. Sadece Firebase Console'dan verilir. */
  official?: boolean;
  createdAt: Timestamp;
}

/** restrictions/{email}: ban ve isim kilidi (asıl yetki burada, profil alanları görüntü içindir) */
export interface Restriction {
  uid: string;
  displayName: string;
  university: string;
  banned: boolean;
  nameLocked: boolean;
  lockedName?: string;
  updatedBy: string;
  updatedAt: Timestamp;
}

export type GroupType = "class" | "community";

/** groups/{groupId} */
export interface Group {
  id: string;
  name: string;
  type: GroupType;
  university: string;
  ownerId: string;
  /** Üye sayısı. Üyelerin kendisi groups/{groupId}/members/{uid} alt koleksiyonunda. */
  memberCount?: number;
  /** Sayacı değiştiren son üyelik (kurallar doğrulama için kullanır) */
  lastMemberId?: string;
  /** Kurucunun atadığı grup yöneticileri (duyuru, etkinlik, kanal yönetimi) */
  adminIds?: string[];
  /** "approval": katılmak için sorular cevaplanır, yönetici onaylar */
  joinMode?: "open" | "approval";
  /** Onaylı katılımda sorulacak sorular (en fazla 5) */
  joinQuestions?: string[];
  /** Moderatör ya da yapay zeka gizlediyse keşifte görünmez, yeni üye alamaz */
  hidden?: boolean;
  /** Topluluk açıklaması (en fazla 300 karakter) */
  description?: string;
  /** Yapay zeka onaylı fotoğraf (Cloud Functions yazar) */
  photoURL?: string;
  photoStatus?: "approved" | "rejected" | "error";
  photoFile?: string;
  createdAt: Timestamp;
}

/** groups/{groupId}/members/{uid} */
export interface GroupMember {
  uid: string;
  university: string;
  joinedAt: Timestamp;
}

/** groups/{groupId}/messages/{messageId} */
export interface Message {
  id: string;
  text: string;
  authorId: string;
  authorName: string;
  createdAt: Timestamp;
}

/** groups/{groupId}/files/{fileId} (dosyanın kendisi Storage'da: storagePath) */
export interface SharedFile {
  id: string;
  name: string;
  size: number;
  contentType: string;
  storagePath: string;
  uploaderId: string;
  uploaderName: string;
  /** Görseller yapay zeka denetiminden geçer: pending -> approved | rejected. Diğer dosyalar: none */
  moderation: "none" | "pending" | "approved" | "rejected";
  createdAt: Timestamp;
}

/** groups/{groupId}/announcements/{id}: sadece grup sahibi yayınlar */
export interface Announcement {
  id: string;
  groupId: string;
  title: string;
  body: string;
  authorId: string;
  authorName: string;
  createdAt: Timestamp;
}

/** groups/{groupId}/events/{id}: kampüs etkinliği ve katılım (RSVP) */
export interface CampusEvent {
  id: string;
  groupId: string;
  title: string;
  description: string;
  location: string;
  startsAt: Timestamp;
  createdBy: string;
  attendeeIds: string[];
  createdAt: Timestamp;
}

/** posts/{postId}: kampüs akışı gönderisi */
export interface Post {
  id: string;
  authorId: string;
  authorName: string;
  university: string;
  text: string;
  likedBy: string[];
  /** uid -> tepki; likedBy'da olup burada olmayan eski beğeniler "love" sayılır */
  reactions?: Record<string, ReactionType>;
  commentCount: number;
  /** Moderatör ya da yapay zeka tarafından gizlendiyse true */
  hidden: boolean;
  /** Ana sayfanın en üstüne sabitlenmiş (sadece Firebase Console'dan) */
  pinned?: boolean;
  /** @etiketlenen kişiler (en fazla 10) */
  mentions?: { uid: string; name: string }[];
  /** Yönetici, resmi StuZync hesabı adına paylaştıysa true */
  asOfficial?: boolean;
  /** Görsel (en fazla 4) ve dosya (en fazla 1) ekleri */
  attachments?: PostAttachment[];
  /** Yazar düzenlediyse son düzenleme zamanı */
  editedAt?: Timestamp;
  /** Yorum sayacını değiştiren son yorumun kimliği (kurallar doğrulama için kullanır) */
  lastCommentId?: string;
  createdAt: Timestamp;
}

/** posts/{postId}/comments/{commentId} */
export interface Comment {
  id: string;
  authorId: string;
  authorName: string;
  text: string;
  hidden: boolean;
  mentions?: { uid: string; name: string }[];
  /** Yanıt verilen yorum (tek seviye: hep ana yorumun kimliği) ve kişi */
  replyTo?: { id: string; authorId: string; authorName: string };
  createdAt: Timestamp;
}

export type ReportTargetType =
  | "post"
  | "comment"
  | "message"
  | "file"
  | "announcement"
  | "event"
  | "user"
  | "group"
  | "experience";
export type ReportReason =
  "spam" | "harassment" | "hate" | "inappropriate" | "impersonation" | "other";

/** reports/{reporterId__targetKey} */
export interface Report {
  id: string;
  reporterId: string;
  university: string;
  targetType: ReportTargetType;
  /** Firestore yolu, ör. "posts/abc" ya da "groups/g1/messages/m1" */
  targetPath: string;
  targetKey: string;
  targetAuthorId: string;
  reason: ReportReason;
  note: string;
  status: "open" | "resolved" | "dismissed";
  /** "user": öğrenci bildirdi, "ai": yapay zeka işaretledi */
  source: "user" | "ai";
  resolution?: string;
  createdAt: Timestamp;
}

/**
 * events/{eventId}: Araştırma ölçümü için anonim kullanım olayları.
 * Yalnızca researchConsent=true olan kullanıcılar için yazılır.
 * İstemciler bu koleksiyonu okuyamaz; analiz Firebase konsolundan/dışa aktarımla yapılır.
 */
export type ResearchEventType =
  | "session_start"
  | "group_created"
  | "group_joined"
  | "message_sent"
  | "file_shared"
  | "announcement_viewed"
  | "event_rsvp"
  | "post_created"
  | "post_liked"
  | "comment_created";

export interface ResearchEvent {
  uid: string;
  type: ResearchEventType;
  groupId?: string;
  createdAt: Timestamp;
}

/** users/{uid}/experiences/{id}: topluluk / görev deneyimi */
export interface Experience {
  id: string;
  /** Topluluk, kulüp ya da kurum adı */
  org: string;
  /** Görev / unvan */
  role: string;
  /** "YYYY-AA" */
  start: string;
  /** "YYYY-AA" ya da null (devam ediyor) */
  end: string | null;
}

/** Gönderi eki. Dosya Storage'da posts/{uid}/{postId}/ altında. */
export interface PostAttachment {
  type: "image" | "file";
  path: string;
  url: string;
  name: string;
  size: number;
  contentType: string;
}

/** groups/{groupId}/channels/{id}: topluluk içindeki alt grup (kanal) */
export interface Channel {
  id: string;
  name: string;
  /** true ise sadece kurucu ve yöneticiler yazabilir */
  adminOnly: boolean;
  description?: string;
  photoURL?: string;
  photoStatus?: "approved" | "rejected" | "error";
  photoFile?: string;
  createdBy: string;
  createdAt: Timestamp;
}

/** groups/{groupId}/joinRequests/{uid}: onaylı katılım isteği */
export interface JoinRequest {
  uid: string;
  displayName: string;
  answers: string[];
  status: "pending" | "approved" | "rejected";
  createdAt?: Timestamp;
}

export const REACTIONS = [
  "love",
  "like",
  "haha",
  "wow",
  "celebrate",
  "insightful",
] as const;
export type ReactionType = (typeof REACTIONS)[number];
export const REACTION_EMOJI: Record<ReactionType, string> = {
  love: "❤️",
  like: "👍",
  haha: "😂",
  wow: "😮",
  celebrate: "🎉",
  insightful: "💡",
};
