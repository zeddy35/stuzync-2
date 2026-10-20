"use client";

import Link from "next/link";
import { Users, Megaphone, FolderOpen, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/logo";
import { useI18n } from "@/i18n/provider";

const icons = [Users, Megaphone, FolderOpen, ShieldCheck];

export default function Home() {
  const { t } = useI18n();
  const l = t.landing;

  return (
    <div className="mx-auto flex min-h-dvh max-w-5xl flex-col px-4 sm:px-6">
      <header className="flex items-center justify-between py-5">
        <Logo />
        <nav className="flex items-center gap-2 text-sm">
          <Link
            href="/login"
            className="rounded-lg px-3 py-2 font-medium hover:bg-line/40"
          >
            {l.login}
          </Link>
          <Link
            href="/register"
            className="rounded-lg bg-brand px-4 py-2 font-semibold text-brand-foreground hover:bg-brand-dark"
          >
            {l.register}
          </Link>
        </nav>
      </header>

      <main className="flex flex-1 flex-col justify-center py-16">
        <p className="mb-3 text-sm font-semibold uppercase tracking-wider text-brand">
          {l.eyebrow}
        </p>
        <h1 className="relative isolate max-w-3xl text-4xl font-bold leading-tight sm:text-6xl">
          {l.titleStart}{" "}
          <span className="relative whitespace-nowrap">
            <span
              aria-hidden
              className="absolute inset-x-0 bottom-1 -z-10 h-3 rounded-sm bg-accent/60 sm:h-4"
            />
            {l.titleHighlight}
          </span>
        </h1>
        <p className="mt-5 max-w-2xl text-lg text-muted">{l.subtitle}</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href="/register"
            className="rounded-xl bg-brand px-6 py-3 font-semibold text-brand-foreground hover:bg-brand-dark"
          >
            {l.ctaPrimary}
          </Link>
          <Link
            href="/login"
            className="rounded-xl border border-line bg-surface px-6 py-3 font-semibold hover:bg-line/40"
          >
            {l.ctaSecondary}
          </Link>
        </div>

        <section className="mt-16 grid gap-4 sm:grid-cols-2">
          {l.features.map(({ title, text }, i) => {
            const Icon = icons[i];
            return (
              <div
                key={title}
                className="rounded-2xl border border-line bg-surface p-5"
              >
                <span className="mb-3 grid size-10 place-items-center rounded-xl bg-brand-soft">
                  <Icon className="size-5 text-brand" aria-hidden />
                </span>
                <h2 className="font-semibold">{title}</h2>
                <p className="mt-1 text-sm text-muted">{text}</p>
              </div>
            );
          })}
        </section>
      </main>

      <footer className="border-t border-line py-6 text-xs text-muted">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 sm:px-6">
          <span>{t.common.tubitak}</span>
          <span className="flex gap-4">
            <Link href="/privacy" className="hover:text-brand">
              {t.common.privacy}
            </Link>
            <Link href="/terms" className="hover:text-brand">
              {t.common.terms}
            </Link>
          </span>
        </div>
      </footer>
    </div>
  );
}
