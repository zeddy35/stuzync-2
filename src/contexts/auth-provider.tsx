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
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import { doc, getDoc, serverTimestamp, writeBatch } from "firebase/firestore";
import {
  firebaseAuth,
  firestore,
  isFirebaseConfigured,
} from "@/lib/firebase/client";
import type { UserProfile } from "@/lib/types";
import { isEduTrEmail, universityKeyFromEmail } from "@/lib/edu";
import { isModerator as checkModerator } from "@/lib/moderation/reports";
import { isAdmin as checkAdmin } from "@/lib/admin";
import { getRestriction } from "@/lib/moderation/restrictions";
import { nameSearchKeys } from "@/lib/search-keys";
import { installErrorReporter } from "@/lib/error-log";

interface AuthState {
  /** Firebase oturumu; giriş yoksa null */
  user: User | null;
  /** Firestore'daki users/{uid} belgesi */
  profile: UserProfile | null;
  /** İlk oturum kontrolü bitene kadar true */
  loading: boolean;
  /** Firebase .env.local ile yapılandırılmamışsa false */
  configured: boolean;
  /** moderators/{uid} kaydı varsa true (panel görünürlüğü; asıl yetki kurallarda) */
  isModerator: boolean;
  /** Platform yöneticisi (admins/{uid}, sadece Firebase Console'dan) */
  isAdmin: boolean;
  refreshProfile: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const configured = isFirebaseConfigured();
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(configured);
  const [isModerator, setIsModerator] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  const loadProfile = useCallback(async (u: User | null) => {
    if (!u) {
      setProfile(null);
      return;
    }
    const ref = doc(firestore(), "users", u.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data() as UserProfile;
      // Asıl kısıt restrictions/{e-posta} belgesinde; profil alanı eksik kalsa bile arayüz bilsin.
      const r = u.email ? await getRestriction(u.email) : null;
      setProfile(
        r
          ? {
              ...data,
              banned: r.banned || data.banned,
              nameLocked: r.nameLocked || data.nameLocked,
            }
          : data,
      );
      return;
    }
    // Kendini onarma: kayıt sırasında profil yazılamadıysa (ağ kopması vb.)
    // hesap profilsiz kalmasın; varsayılanlarla (onay kapalı) yeniden oluştur.
    // Sadece e-postası doğrulanmış kullanıcılar için: kayıt anında (doğrulanmamışken)
    // kayıt sayfasının kendi profil yazımıyla yarışmasın diye.
    const email = u.email?.toLowerCase() ?? "";
    const university = universityKeyFromEmail(email);
    if (!u.emailVerified || !isEduTrEmail(email) || !university) {
      setProfile(null);
      return;
    }
    const fallbackName = (u.displayName?.trim() || email.split("@")[0])
      .slice(0, 80)
      .padEnd(2, ".");
    const batch = writeBatch(firestore());
    batch.set(ref, {
      uid: u.uid,
      displayName: fallbackName,
      searchKeys: nameSearchKeys(fallbackName),
      university,
      researchConsent: false,
      createdAt: serverTimestamp(),
    });
    // Gizli belge kayıtta yazıldıysa tekrar yazılmaz (create kuralı ikinci yazımı reddeder).
    const privRef = doc(firestore(), "users", u.uid, "private", "account");
    if (!(await getDoc(privRef)).exists()) batch.set(privRef, { email });
    await batch.commit();
    const fresh = await getDoc(ref);
    setProfile(fresh.exists() ? (fresh.data() as UserProfile) : null);
  }, []);

  // Hata takibi: yakalanmamış hatalar yönetici paneline düşer
  useEffect(() => installErrorReporter(), []);

  useEffect(() => {
    if (!configured) return;
    return onAuthStateChanged(firebaseAuth(), async (u) => {
      setUser(u);
      try {
        await loadProfile(u);
        const verified = !!u?.emailVerified;
        const [mod, adm] = verified
          ? await Promise.all([checkModerator(u.uid), checkAdmin(u.uid)])
          : [false, false];
        setIsModerator(mod);
        setIsAdmin(adm);
      } catch (err) {
        console.warn("Profil yüklenemedi:", err);
        setProfile(null);
      } finally {
        setLoading(false);
      }
    });
  }, [configured, loadProfile]);

  const refreshProfile = useCallback(async () => {
    const u = firebaseAuth().currentUser;
    if (u) {
      await u.reload();
      // E-posta doğrulandıktan sonra güvenlik kurallarının yeni durumu görmesi için token yenilenir.
      await u.getIdToken(true);
    }
    setUser(firebaseAuth().currentUser);
    await loadProfile(firebaseAuth().currentUser);
  }, [loadProfile]);

  const logout = useCallback(async () => {
    await signOut(firebaseAuth());
  }, []);

  const value = useMemo(
    () => ({
      user,
      profile,
      loading,
      configured,
      isModerator,
      isAdmin,
      refreshProfile,
      logout,
    }),
    [
      user,
      profile,
      loading,
      configured,
      isModerator,
      isAdmin,
      refreshProfile,
      logout,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth, AuthProvider içinde kullanılmalı.");
  return ctx;
}
