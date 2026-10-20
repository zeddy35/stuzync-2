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
  getCountFromServer,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from "firebase/firestore";
import { firestore } from "@/lib/firebase/client";
import type { UserProfile } from "@/lib/types";

/** Resmi StuZync hesabının takip kimliği */
export const OFFICIAL_ID = "stuzync";

const followId = (follower: string, target: string) => `${follower}__${target}`;

interface FollowState {
  /** Takip ettiklerim (uid'ler ve/veya "stuzync") */
  following: Set<string>;
  /** Beni takip edenler */
  followers: Set<string>;
  ready: boolean;
  follow: (target: string) => Promise<void>;
  unfollow: (target: string) => Promise<void>;
}

const Ctx = createContext<FollowState>({
  following: new Set(),
  followers: new Set(),
  ready: false,
  follow: async () => {},
  unfollow: async () => {},
});

export const useFollow = () => useContext(Ctx);

/** Oturum boyunca tek dinleyici: tüm butonlar bu bağlamı paylaşır. */
export function FollowProvider({
  profile,
  children,
}: {
  profile: UserProfile | null;
  children: ReactNode;
}) {
  const [following, setFollowing] = useState<Set<string>>(new Set());
  const [followers, setFollowers] = useState<Set<string>>(new Set());
  const [ready, setReady] = useState(false);
  const uid = profile?.uid;
  const uni = profile?.university;

  useEffect(() => {
    if (!uid || !uni) return;
    const col = collection(firestore(), "follows");
    const u1 = onSnapshot(
      query(
        col,
        where("university", "==", uni),
        where("followerId", "==", uid),
        limit(1000),
      ),
      (s) => {
        setFollowing(new Set(s.docs.map((d) => d.get("targetId") as string)));
        setReady(true);
      },
      () => setReady(true),
    );
    const u2 = onSnapshot(
      query(
        col,
        where("university", "==", uni),
        where("targetId", "==", uid),
        limit(1000),
      ),
      (s) =>
        setFollowers(new Set(s.docs.map((d) => d.get("followerId") as string))),
      () => {},
    );
    return () => {
      u1();
      u2();
    };
  }, [uid, uni]);

  const follow = useCallback(
    async (target: string) => {
      if (!uid || !uni || target === uid) return;
      setFollowing((s) => new Set(s).add(target)); // anında göster
      try {
        await setDoc(doc(firestore(), "follows", followId(uid, target)), {
          followerId: uid,
          targetId: target,
          university: uni,
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        setFollowing((s) => {
          const n = new Set(s);
          n.delete(target);
          return n;
        });
        throw err;
      }
    },
    [uid, uni],
  );

  const unfollow = useCallback(
    async (target: string) => {
      if (!uid) return;
      setFollowing((s) => {
        const n = new Set(s);
        n.delete(target);
        return n;
      });
      await deleteDoc(doc(firestore(), "follows", followId(uid, target)));
    },
    [uid],
  );

  const value = useMemo(
    () => ({ following, followers, ready, follow, unfollow }),
    [following, followers, ready, follow, unfollow],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Bir kişinin (ya da StuZync'in) takipçi / takip sayıları. */
export function useFollowCounts(
  target: string | undefined,
  university: string | undefined,
) {
  const [counts, setCounts] = useState<{
    followers: number;
    following: number;
  } | null>(null);
  const { following: mine } = useFollow();
  useEffect(() => {
    if (!target || !university) return;
    const col = collection(firestore(), "follows");
    const uni = where("university", "==", university);
    let alive = true;
    void Promise.all([
      getCountFromServer(query(col, uni, where("targetId", "==", target))),
      getCountFromServer(query(col, uni, where("followerId", "==", target))),
    ])
      .then(
        ([a, b]) =>
          alive &&
          setCounts({ followers: a.data().count, following: b.data().count }),
      )
      .catch(() => alive && setCounts(null));
    return () => {
      alive = false;
    };
    // Takip edince sayı yenilensin
  }, [target, university, mine]);
  return counts;
}
