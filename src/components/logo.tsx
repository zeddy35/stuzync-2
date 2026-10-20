import Link from "next/link";
import { cn } from "@/lib/cn";

/** Yıldırım şeklindeki "Z": StuZync'in imza harfi. */
const BOLT_Z =
  "16,14 48,14 48,21 33,33 40,33 26,46 48,46 48,51 16,51 16,44 30,33 23,33 38,21 16,21";

/** Kare ikon: favicon, uygulama ikonu ve küçük alanlar için. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn("size-8", className)} aria-hidden>
      <rect x="2" y="2" width="60" height="60" rx="16" fill="var(--brand)" />
      <polygon points={BOLT_Z} fill="var(--accent)" />
    </svg>
  );
}

/** Yazı logo: "Stu" + yıldırım Z + "ync". */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center font-display font-extrabold tracking-tight",
        className,
      )}
    >
      Stu
      <svg
        viewBox="12 10 40 44"
        className="mx-[0.02em] h-[0.8em] w-auto"
        aria-hidden
      >
        <polygon points={BOLT_Z} fill="var(--accent)" />
      </svg>
      ync
    </span>
  );
}

export function Logo({
  showMark = false,
  href = "/",
}: {
  showMark?: boolean;
  href?: string;
}) {
  return (
    <Link href={href} className="flex items-center gap-2" aria-label="StuZync">
      {showMark && <LogoMark />}
      <Wordmark className="text-2xl" />
    </Link>
  );
}
