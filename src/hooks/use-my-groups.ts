"use client";

import { useEffect, useMemo, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { firestore } from "@/lib/firebase/client";
import { useFollow } from "@/lib/follows";
import { myGroupsQuery, toGroup } from "@/lib/groups";
import type { Group, UserProfile } from "@/lib/types";

/** Kullanıcının üye olduğu gruplar (gerçek zamanlı). Yüklenirken null. */
export function useMyGroups(profile: UserProfile | null) {
  const [groups, setGroups] = useState<Group[] | null>(null);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    if (!profile) return;
    return onSnapshot(
      myGroupsQuery(profile),
      (s) => setGroups(s.docs.map(toGroup)),
      setError,
    );
  }, [profile]);

  return { groups, error };
}

/**
 * Üye olunan gruplar + takip edilen topluluklar (duyuru/etkinlik akışları için).
 * Takip edilen topluluğun sadece duyuru ve etkinlikleri okunabilir (kurallar).
 */
export function useFeedGroups(profile: UserProfile | null) {
  const { groups: mine, error } = useMyGroups(profile);
  const { following } = useFollow();
  const ids = [...following]
    .filter((x) => x.startsWith("group:"))
    .map((x) => x.slice(6));
  const key = ids.sort().join(",");
  const [followed, setFollowed] = useState<Record<string, Group>>({});

  useEffect(() => {
    if (!key) {
      setFollowed({});
      return;
    }
    const unsubs = key.split(",").map((id) =>
      onSnapshot(
        doc(firestore(), "groups", id),
        (s) =>
          setFollowed((prev) => {
            const next = { ...prev };
            if (s.exists())
              next[id] = { id: s.id, ...(s.data() as Omit<Group, "id">) };
            else delete next[id];
            return next;
          }),
        () => {},
      ),
    );
    // Takibi bırakılanları çıkar
    setFollowed((prev) =>
      Object.fromEntries(
        Object.entries(prev).filter(([id]) => key.split(",").includes(id)),
      ),
    );
    return () => unsubs.forEach((u) => u());
  }, [key]);

  const groups = useMemo(() => {
    if (mine === null) return null;
    const have = new Set(mine.map((g) => g.id));
    return [...mine, ...Object.values(followed).filter((g) => !have.has(g.id))];
  }, [mine, followed]);

  return { groups, error };
}
