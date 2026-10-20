"use client";

import Link from "next/link";
import { Wordmark } from "@/components/logo";

export function StatusPage({
  code,
  title,
  text,
  action,
  homeLabel,
}: {
  code: string;
  title: string;
  text: string;
  action?: React.ReactNode;
  homeLabel: string;
}) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-4 text-center">
      <Wordmark className="text-2xl" />
      <p className="mt-10 font-display text-7xl font-extrabold text-brand">{code}</p>
      <h1 className="mt-3 text-2xl font-bold">{title}</h1>
      <p className="mt-2 max-w-sm text-muted">{text}</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        {action}
        <Link
          href="/"
          className="rounded-xl border border-line bg-surface px-5 py-2.5 text-sm font-semibold hover:bg-line/40"
        >
          {homeLabel}
        </Link>
      </div>
    </div>
  );
}
