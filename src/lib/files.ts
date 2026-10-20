import {
  collection,
  deleteDoc,
  doc,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  type DocumentData,
  type QueryDocumentSnapshot,
} from "firebase/firestore";
import {
  deleteObject,
  getDownloadURL,
  ref,
  uploadBytesResumable,
} from "firebase/storage";
import { firestore, storage } from "@/lib/firebase/client";
import { logResearchEvent } from "@/lib/research";
import type { SharedFile, UserProfile } from "@/lib/types";

/** storage.rules ile birebir aynı sınırlar (istemcide erken uyarı için). */
export const MAX_FILE_BYTES = 20 * 1024 * 1024;

const ALLOWED_TYPE = new RegExp(
  "^(application/pdf|image/(png|jpeg|webp|gif)|text/plain|application/zip|application/x-zip-compressed" +
    "|application/msword|application/vnd\\.ms-(excel|powerpoint)" +
    "|application/vnd\\.openxmlformats-officedocument\\..*)$",
);

/** <input accept> için */
export const ACCEPT_ATTR =
  ".pdf,.png,.jpg,.jpeg,.webp,.gif,.txt,.zip,.doc,.docx,.xls,.xlsx,.ppt,.pptx";

/** Tarayıcı türü boş bırakırsa (bazı Windows/Office kurulumlarında olur) uzantıdan çıkar. */
const EXT_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  gif: "image/gif",
  txt: "text/plain",
  zip: "application/zip",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
};

export function resolveContentType(file: File): string {
  if (file.type) return file.type;
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  return EXT_TYPES[ext] ?? "";
}

export type FileValidationError = "emptyFile" | "tooLarge" | "badType" | null;

export function validateFile(file: File): FileValidationError {
  if (file.size === 0) return "emptyFile";
  if (file.size > MAX_FILE_BYTES) return "tooLarge";
  if (!ALLOWED_TYPE.test(resolveContentType(file))) return "badType";
  return null;
}

export function toSharedFile(
  snap: QueryDocumentSnapshot<DocumentData>,
): SharedFile {
  return { id: snap.id, ...(snap.data() as Omit<SharedFile, "id">) };
}

export function filesQuery(groupId: string) {
  return query(
    collection(firestore(), "groups", groupId, "files"),
    orderBy("createdAt", "desc"),
  );
}

/**
 * Dosyayı Storage'a yükler, ardından Firestore'a meta verisini yazar.
 * Meta veri yazılamazsa Storage'daki dosya geri silinir (yetim dosya kalmasın).
 */
export function uploadFile(
  profile: UserProfile,
  groupId: string,
  file: File,
  onProgress: (percent: number) => void,
): Promise<void> {
  const metaRef = doc(collection(firestore(), "groups", groupId, "files"));
  const storagePath = `groups/${groupId}/${metaRef.id}`;
  const objectRef = ref(storage(), storagePath);
  const name = file.name.trim().slice(0, 200) || "dosya";
  const contentType = resolveContentType(file);

  const task = uploadBytesResumable(objectRef, file, {
    contentType,
    // Tarayıcıda açılır, kaydedilirken orijinal adıyla kaydedilir.
    contentDisposition: `inline; filename*=UTF-8''${encodeURIComponent(name)}`,
    customMetadata: { uploaderId: profile.uid },
  });

  return new Promise((resolve, reject) => {
    task.on(
      "state_changed",
      (s) => onProgress(Math.round((s.bytesTransferred / s.totalBytes) * 100)),
      reject,
      async () => {
        try {
          await setDoc(metaRef, {
            name,
            size: file.size,
            contentType,
            storagePath,
            uploaderId: profile.uid,
            uploaderName: profile.displayName,
            // Görseller yapay zeka denetimine girer (functions/moderateImage)
            moderation: contentType.startsWith("image/") ? "pending" : "none",
            createdAt: serverTimestamp(),
          });
          void logResearchEvent(
            profile.uid,
            profile.researchConsent,
            "file_shared",
            groupId,
          );
          resolve();
        } catch (err) {
          await deleteObject(objectRef).catch(() => undefined);
          reject(err);
        }
      },
    );
  });
}

/**
 * Dosyayı yeni sekmede açar. Sekme, açılır pencere engelleyicilere takılmamak
 * için tıklama anında boş açılır, adres gelince yönlendirilir.
 */
export async function openFile(file: SharedFile) {
  const tab = window.open("", "_blank");
  try {
    const url = await getDownloadURL(ref(storage(), file.storagePath));
    if (tab) {
      tab.opener = null;
      tab.location.href = url;
    } else {
      window.location.href = url;
    }
  } catch (err) {
    tab?.close();
    throw err;
  }
}

export async function deleteFile(groupId: string, file: SharedFile) {
  await deleteObject(ref(storage(), file.storagePath)).catch((err) => {
    // Dosya Storage'da zaten yoksa meta veriyi yine de temizle.
    if (err?.code !== "storage/object-not-found") throw err;
  });
  await deleteDoc(doc(firestore(), "groups", groupId, "files", file.id));
}

export function formatBytes(bytes: number, locale: string): string {
  const units = ["B", "KB", "MB", "GB"];
  let v = bytes;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: i === 0 ? 0 : 1 }).format(v)} ${units[i]}`;
}
