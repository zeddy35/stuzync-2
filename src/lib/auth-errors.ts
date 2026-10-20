import { FirebaseError } from "firebase/app";
import type { Dictionary } from "@/i18n/dictionaries";

type ErrorKey = keyof Dictionary["auth"]["errors"];

const ALIASES: Record<string, ErrorKey> = {
  "auth/wrong-password": "auth/invalid-credential",
  "auth/user-not-found": "auth/invalid-credential",
};

/** Firebase hata kodlarını seçili dildeki kullanıcı dostu mesaja çevirir. */
export function authErrorMessage(err: unknown, t: Dictionary): string {
  const errors = t.auth.errors;
  if (err instanceof FirebaseError) {
    const key = (ALIASES[err.code] ?? err.code) as ErrorKey;
    if (key in errors) return errors[key];
  }
  return errors.unknown;
}
