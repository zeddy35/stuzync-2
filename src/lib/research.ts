import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { firestore } from "@/lib/firebase/client";
import type { ResearchEventType } from "@/lib/types";

/**
 * TÜBİTAK 2209-A pilot çalışmasının ölçüm katmanı.
 *
 * Araştırma sorusu: "Bütünleşik bir öğrenci platformu, bilgi paylaşımını ve
 * topluluk etkileşimini ölçülebilir biçimde artırır mı?"
 *
 * Bu fonksiyon yalnızca olay türünü, kullanıcı kimliğini ve (varsa) grup
 * kimliğini kaydeder. Mesaj içeriği ASLA kaydedilmez. Kullanıcı onay
 * vermediyse hiçbir şey yazılmaz.
 */
export async function logResearchEvent(
  uid: string,
  consent: boolean,
  type: ResearchEventType,
  groupId?: string,
): Promise<void> {
  if (!consent) return;
  try {
    await addDoc(collection(firestore(), "events"), {
      uid,
      type,
      ...(groupId ? { groupId } : {}),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    // Ölçüm hatası kullanıcı deneyimini asla bozmamalı.
    console.warn("Araştırma olayı kaydedilemedi:", err);
  }
}
