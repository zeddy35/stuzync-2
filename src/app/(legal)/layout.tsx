import Link from "next/link";
import { Logo } from "@/components/logo";

export default function LegalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-dvh">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-16 max-w-3xl items-center justify-between px-4">
          <Logo />
          <nav className="flex gap-4 text-sm text-muted">
            <Link href="/privacy" className="hover:text-brand">
              KVKK
            </Link>
            <Link href="/terms" className="hover:text-brand">
              Terms
            </Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-10">
        <article className="legal rounded-2xl border border-line bg-surface p-6 sm:p-10">
          {children}
        </article>
      </main>
    </div>
  );
}
