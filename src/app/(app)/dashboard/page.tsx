"use client";

import Link from "next/link";
import {
  Users,
  Megaphone,
  Newspaper,
  CalendarDays,
  ArrowRight,
} from "lucide-react";
import { useAuth } from "@/contexts/auth-provider";
import { useI18n } from "@/i18n/provider";
import { universityName } from "@/lib/edu";
import { cn } from "@/lib/cn";

export default function DashboardPage() {
  const { profile } = useAuth();
  const { t } = useI18n();
  const d = t.dashboard;
  const firstName = profile?.displayName?.split(" ")[0];

  const modules = [
    { icon: Newspaper, ...d.modules.feed, href: "/feed" },
    { icon: Users, ...d.modules.groups, href: "/groups" },
    { icon: Megaphone, ...d.modules.announcements, href: "/announcements" },
    { icon: CalendarDays, ...d.modules.events, href: "/events" },
  ];

  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-2xl font-bold">{d.hello(firstName)}</h1>
      {profile?.university && (
        <p className="mt-1 text-sm text-muted">
          {universityName(profile.university)}
        </p>
      )}

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {modules.map(({ icon: Icon, title, text, href }) => {
          const body = (
            <>
              <div className="flex items-center justify-between">
                <span className="grid size-10 place-items-center rounded-xl bg-brand-soft">
                  <Icon className="size-5 text-brand" aria-hidden />
                </span>
                {href ? (
                  <ArrowRight className="size-5 text-muted" aria-hidden />
                ) : (
                  <span className="rounded-full bg-line/60 px-2.5 py-0.5 text-xs text-muted">
                    {d.soon}
                  </span>
                )}
              </div>
              <h2 className="mt-3 font-semibold">{title}</h2>
              <p className="mt-1 text-sm text-muted">{text}</p>
            </>
          );
          const cls = cn(
            "rounded-2xl border border-line bg-surface p-5",
            href && "transition-colors hover:border-brand",
          );
          return href ? (
            <Link key={title} href={href} className={cls}>
              {body}
            </Link>
          ) : (
            <div key={title} className={cn(cls, "opacity-70")}>
              {body}
            </div>
          );
        })}
      </div>
    </div>
  );
}
