"use client";

import { useEffect, useState } from "react";
import { onSnapshot } from "firebase/firestore";
import { myGroupsQuery, toGroup } from "@/lib/groups";
import type { Group, UserProfile } from "@/lib/types";

/** Kullanıcının üye olduğu gruplar (gerçek zamanlı). Yüklenirken null. */
export function useMyGroups(profile: UserProfile | null) {
  const [groups, setGroups] = useState<Group[] | null>(null);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    if (!profile) return;
    return onSnapshot(myGroupsQuery(profile), (s) => setGroups(s.docs.map(toGroup)), setError);
  }, [profile]);

  return { groups, error };
}
