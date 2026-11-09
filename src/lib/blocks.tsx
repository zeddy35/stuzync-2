"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from "firebase/firestore";
import { firestore } from "@/lib/firebase/client";
import type { UserProfile } from "@/lib/types";

/**
 * Engelleme: blocks/{engelleyen__engellenen}.
 * İki taraf birbirine DM atamaz, yorum yapamaz, takip edemez (kurallar) ve
 * birbirinin gönderi ve yorumlarını akışta görmez (istemci). Gruplar etkilenmez.
 */
const blockId = (blocker: string, blocked: string) => `${blocker}__${blocked}`;

interface BlockState {
  /** Benim engellediklerim */
  blocked: Set<string>;
  /** Beni engelleyenler */
  blockedBy: Set<string>;
  /** İki yönden biri engellediyse true: içerik gizlenir, DM kapanır */
  isHidden: (uid: string | undefined | null) => boolean;
  block: (uid: string) => Promise<void>;
  unblock: (uid: string) => Promise<void>;
}

const Ctx = createContext<BlockState>({
  blocked: new Set(),
  blockedBy: new Set(),
  isHidden: () => false,
  block: async () => {},
  unblock: async () => {},
});

export const useBlocks = () => useContext(Ctx);

/** Oturum boyunca tek dinleyici. */
export function BlockProvider({
  profile,
  children,
}: {
  profile: UserProfile | null;
  children: ReactNode;
}) {
  const [blocked, setBlocked] = useState<Set<string>>(new Set());
  const [blockedBy, setBlockedBy] = useState<Set<string>>(new Set());
  const uid = profile?.uid;
  const uni = profile?.university;

  useEffect(() => {
    if (!uid) return;
    const col = collection(firestore(), "blocks");
    const u1 = onSnapshot(
      query(col, where("blockerId", "==", uid)),
      (s) =>
        setBlocked(new Set(s.docs.map((d) => d.get("blockedId") as string))),
      () => {},
    );
    const u2 = onSnapshot(
      query(col, where("blockedId", "==", uid)),
      (s) =>
        setBlockedBy(new Set(s.docs.map((d) => d.get("blockerId") as string))),
      () => {},
    );
    return () => {
      u1();
      u2();
    };
  }, [uid]);

  const block = useCallback(
    async (target: string) => {
      if (!uid || !uni || target === uid) return;
      await setDoc(doc(firestore(), "blocks", blockId(uid, target)), {
        blockerId: uid,
        blockedId: target,
        university: uni,
        createdAt: serverTimestamp(),
      });
      // Engellenen kişiyi takip etmeyi de bırak
      await deleteDoc(doc(firestore(), "follows", `${uid}__${target}`)).catch(
        () => {},
      );
    },
    [uid, uni],
  );

  const unblock = useCallback(
    async (target: string) => {
      if (!uid) return;
      await deleteDoc(doc(firestore(), "blocks", blockId(uid, target)));
    },
    [uid],
  );

  const value = useMemo<BlockState>(
    () => ({
      blocked,
      blockedBy,
      isHidden: (x) => !!x && (blocked.has(x) || blockedBy.has(x)),
      block,
      unblock,
    }),
    [blocked, blockedBy, block, unblock],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
