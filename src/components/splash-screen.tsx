import { Wordmark } from "@/components/logo";
import { cn } from "@/lib/cn";

/**
 * Yükleme ekranı: "StuZync" yazısı soldan sağa yumuşakça belirir,
 * ardından yıldırım Z hafifçe nabız atar. Hareket azaltma tercihinde animasyon yok.
 * inline: kart içinde (ör. e-posta işlem sayfası); aksi halde tam ekran.
 */
export function SplashScreen({
  inline = false,
  label,
}: {
  inline?: boolean;
  label?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "flex flex-col items-center justify-center gap-4",
        inline ? "py-10" : "fixed inset-0 z-50 bg-background",
      )}
    >
      <span className="stz-splash">
        <Wordmark className={inline ? "text-3xl" : "text-4xl sm:text-5xl"} />
      </span>
      <span className="stz-splash-bar" aria-hidden />
      <span className={label ? "text-sm text-muted" : "sr-only"}>
        {label ?? "StuZync"}
      </span>
    </div>
  );
}
