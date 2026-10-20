import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { storage } from "@/lib/firebase/client";
import type { PostAttachment } from "@/lib/types";

export const MAX_IMAGES = 4;
export const MAX_POST_FILE = 10 * 1024 * 1024;
export const IMAGE_ACCEPT = "image/jpeg,image/png,image/webp,image/gif";
export const DOC_ACCEPT =
  ".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,application/pdf,text/plain," +
  "application/msword,application/vnd.ms-powerpoint,application/vnd.ms-excel," +
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document," +
  "application/vnd.openxmlformats-officedocument.presentationml.presentation," +
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

const DOC_TYPES: Record<string, string> = {
  pdf: "application/pdf",
  txt: "text/plain",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};

export function docContentType(file: File): string | null {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  const byExt = DOC_TYPES[ext];
  if (file.type && Object.values(DOC_TYPES).includes(file.type))
    return file.type;
  return byExt ?? null;
}

export function isImage(file: File) {
  return /^image\/(jpeg|png|webp|gif)$/.test(file.type);
}

/**
 * Görseli en fazla 1600 px'e küçültüp JPEG yapar: dosya küçülür ve
 * konum (EXIF/GPS) bilgisi silinir. GIF'ler (animasyon bozulmasın) olduğu gibi kalır.
 */
async function prepareImage(
  file: File,
): Promise<{ blob: Blob; type: string; ext: string }> {
  if (file.type === "image/gif")
    return { blob: file, type: "image/gif", ext: "gif" };
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("toBlob"))),
      "image/jpeg",
      0.85,
    ),
  );
  return { blob, type: "image/jpeg", ext: "jpg" };
}

/** Dosya adını Storage yolu için güvenli hale getirir. */
const safeName = (name: string) =>
  name
    .normalize("NFKD")
    .replace(/[^\w.\-]+/g, "_")
    .slice(-80) || "dosya";

export async function uploadPostAttachments(
  uid: string,
  postId: string,
  images: File[],
  doc: File | null,
): Promise<PostAttachment[]> {
  const out: PostAttachment[] = [];
  for (const [i, img] of images.slice(0, MAX_IMAGES).entries()) {
    const { blob, type, ext } = await prepareImage(img);
    const path = `posts/${uid}/${postId}/img-${i + 1}.${ext}`;
    const r = ref(storage(), path);
    await uploadBytes(r, blob, {
      contentType: type,
      cacheControl: "public, max-age=31536000",
    });
    out.push({
      type: "image",
      path,
      url: await getDownloadURL(r),
      name: img.name.slice(0, 120),
      size: blob.size,
      contentType: type,
    });
  }
  if (doc) {
    const type = docContentType(doc);
    if (!type) throw new Error("badType");
    const path = `posts/${uid}/${postId}/${safeName(doc.name)}`;
    const r = ref(storage(), path);
    await uploadBytes(r, doc, {
      contentType: type,
      contentDisposition: `inline; filename*=UTF-8''${encodeURIComponent(doc.name)}`,
    });
    out.push({
      type: "file",
      path,
      url: await getDownloadURL(r),
      name: doc.name.slice(0, 120),
      size: doc.size,
      contentType: type,
    });
  }
  return out;
}
