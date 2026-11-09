"use client";

import { useEffect, useMemo, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { firestore } from "@/lib/firebase/client";
import { useFollow } from "@/lib/follows";
import { myMembershipsQuery } from "@/lib/groups";
import type { Group, UserProfile } from "@/lib/types";

/**
 * Verilen grup kimliklerinin belgelerini gerçek zamanlı izler.
 * Silinmiş ya da okunamayan gruplar listeden düşer. Tümü gelene kadar null.
 */
function useGroupDocs(ids: string[] | null) {
  const key = ids ? [...ids].sort().join(",") : null;
  const [docs, setDocs] = useState<Record<string, Group | null>>({});

  useEffect(() => {
    if (!key) {
      setDocs({});
      return;
    }
    const list = key.split(",");
    // Artık izlenmeyenleri çıkar
    setDocs((prev) =>
      Object.fromEntries(
        Object.entries(prev).filter(([id]) => list.includes(id)),
      ),
    );
    const unsubs = list.map((id) =>
      onSnapshot(
        doc(firestore(), "groups", id),
        (s) =>
          setDocs((prev) => ({
            ...prev,
            [id]: s.exists()
              ? { id: s.id, ...(s.data() as Omit<Group, "id">) }
              : null,
          })),
        () => setDocs((prev) => ({ ...prev, [id]: null })),
      ),
    );
    return () => unsubs.forEach((u) => u());
  }, [key]);

  return useMemo(() => {
    if (ids === null) return null;
    if (!key) return [];
    const list = key.split(",");
    if (list.some((id) => !(id in docs))) return null;
    return list.map((id) => docs[id]).filter((g): g is Group => !!g);
  }, [ids, key, docs]);
}

/** Kullanıcının üyelik belgelerinden grup kimlikleri (gerçek zamanlı). Yüklenirken null. */
export function useMyGroupIds(profile: UserProfile | null) {
  const [ids, setIds] = useState<string[] | null>(null);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    if (!profile) return;
    return onSnapshot(
      myMembershipsQuery(profile),
      (s) =>
        setIds(
          s.docs
            .map((d) => d.ref.parent.parent?.id)
            .filter((id): id is string => !!id),
        ),
      setError,
    );
  }, [profile]);

  return { ids, error };
}

/** Kullanıcının üye olduğu gruplar (gerçek zamanlı). Yüklenirken null. */
export function useMyGroups(profile: UserProfile | null) {
  const { ids, error } = useMyGroupIds(profile);
  const groups = useGroupDocs(ids);
  return { groups, error };
}

/**
 * Üye olunan gruplar + takip edilen topluluklar (duyuru/etkinlik akışları için).
 * Takip edilen topluluğun sadece duyuru ve etkinlikleri okunabilir (kurallar).
 */
export function useFeedGroups(profile: UserProfile | null) {
  const { groups: mine, error } = useMyGroups(profile);
  const { following } = useFollow();
  const followedIds = useMemo(
    () =>
      [...following]
        .filter((x) => x.startsWith("group:"))
        .map((x) => x.slice(6)),
    [following],
  );
  const followed = useGroupDocs(followedIds);

  const groups = useMemo(() => {
    if (mine === null) return null;
    const have = new Set(mine.map((g) => g.id));
    return [...mine, ...(followed ?? []).filter((g) => !have.has(g.id))];
  }, [mine, followed]);

  return { groups, error };
}
