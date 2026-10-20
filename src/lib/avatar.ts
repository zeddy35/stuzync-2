import { deleteField, doc, updateDoc } from "firebase/firestore";
import { ref, uploadBytes } from "firebase/storage";
import { firestore, storage } from "@/lib/firebase/client";

export const AVATAR_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const AVATAR_MAX_INPUT = 10 * 1024 * 1024;
const SIZE = 320;

export function validateAvatar(file: File): "badType" | "tooLarge" | null {
  if (!AVATAR_TYPES.includes(file.type)) return "badType";
  if (file.size > AVATAR_MAX_INPUT) return "tooLarge";
  return null;
}

/**
 * Fotoğrafı ortadan kare kırpıp 320x320 JPEG'e küçültür. Böylece dosya ~30-60 KB olur
 * ve fotoğrafın içindeki konum (EXIF/GPS) bilgisi de silinmiş olur (KVKK).
 */
export async function toSquareJpeg(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.drawImage(
    bitmap,
    (bitmap.width - side) / 2,
    (bitmap.height - side) / 2,
    side,
    side,
    0,
    0,
    SIZE,
    SIZE,
  );
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("toBlob"))),
      "image/jpeg",
      0.85,
    ),
  );
}

/** Yükler ve dosya adını döner. Onay/ret sonucu users/{uid} belgesine Cloud Functions yazar. */
export async function uploadAvatar(uid: string, file: File): Promise<string> {
  const blob = await toSquareJpeg(file);
  const name = `${Date.now()}.jpg`;
  await uploadBytes(ref(storage(), `avatars/${uid}/${name}`), blob, {
    contentType: "image/jpeg",
    cacheControl: "public, max-age=31536000",
  });
  return name;
}

export async function removeAvatar(uid: string) {
  await updateDoc(doc(firestore(), "users", uid), { photoURL: deleteField() });
}
