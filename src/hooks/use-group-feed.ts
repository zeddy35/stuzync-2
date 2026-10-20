"use client";

import { useEffect, useMemo, useState } from "react";
import {
  onSnapshot,
  type DocumentData,
  type Query,
  type QueryDocumentSnapshot,
} from "firebase/firestore";
import type { Group } from "@/lib/types";

/**
 * Kullanıcının tüm gruplarındaki bir alt koleksiyonu (duyurular, etkinlikler)
 * tek akışta birleştirir. Her grup için ayrı dinleyici açılır; güvenlik
 * kuralları grup bazında kontrol edildiği için bu yöntem kurallarla birebir uyumludur.
 */
export function useGroupFeed<T>(
  groups: Group[] | null,
  makeQuery: (groupId: string) => Query<DocumentData>,
  map: (snap: QueryDocumentSnapshot<DocumentData>) => T,
  sort: (a: T, b: T) => number,
) {
  const [byGroup, setByGroup] = useState<Record<string, T[]>>({});
  const [error, setError] = useState<unknown>(null);
  const groupKey =
    groups
      ?.map((g) => g.id)
      .sort()
      .join(",") ?? null;

  useEffect(() => {
    if (groupKey === null) return;
    const ids = groupKey ? groupKey.split(",") : [];
    setByGroup((prev) =>
      Object.fromEntries(ids.filter((id) => id in prev).map((id) => [id, prev[id]])),
    );
    const unsubs = ids.map((id) =>
      onSnapshot(
        makeQuery(id),
        (s) => setByGroup((prev) => ({ ...prev, [id]: s.docs.map(map) })),
        (err) => {
          // Gruptan yeni çıkarıldıysan o grubun dinleyicisi reddedilir; akışın geri kalanı çalışmaya devam etsin.
          setByGroup((prev) => ({ ...prev, [id]: [] }));
          if ((err as { code?: string }).code !== "permission-denied") setError(err);
        },
      ),
    );
    return () => unsubs.forEach((u) => u());
    // makeQuery/map modül seviyesinde sabit fonksiyonlar olarak verilmeli.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [groupKey]);

  const items = useMemo(() => {
    if (groupKey === null) return null;
    const ids = groupKey ? groupKey.split(",") : [];
    // Tüm grupların ilk sonucu gelene kadar yükleniyor say.
    if (ids.some((id) => !(id in byGroup))) return null;
    return ids.flatMap((id) => byGroup[id]).sort(sort);
  }, [byGroup, groupKey, sort]);

  return { items, error };
}
