"use client";

import { Globe, Monitor } from "lucide-react";
import { useI18n, type LocalePreference } from "@/i18n/provider";
import { LOCALES, LOCALE_NAMES } from "@/i18n/dictionaries";
import { cn } from "@/lib/cn";
import { useAuth } from "@/contexts/auth-provider";
import { ProfileForm } from "@/components/settings/profile-form";
import { AvatarForm } from "@/components/settings/avatar-form";
import { ExperienceSection } from "@/components/profile/experience-section";
import { DeleteAccount } from "@/components/settings/delete-account";
import { BlockedList } from "@/components/settings/blocked-list";

export default function SettingsPage() {
  const { t, preference, setPreference } = useI18n();
  const { profile } = useAuth();

  const options: { value: LocalePreference; label: string }[] = [
    { value: "system", label: t.settings.system },
    ...LOCALES.map((l) => ({ value: l, label: LOCALE_NAMES[l] })),
  ];

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="text-2xl font-bold">{t.settings.title}</h1>

      {profile && <AvatarForm key={`a-${profile.uid}`} profile={profile} />}
      {profile && <ProfileForm key={profile.uid} profile={profile} />}
      {profile && (
        <div className="mt-6">
          <ExperienceSection uid={profile.uid} editable />
        </div>
      )}

      <section className="mt-6 rounded-2xl border border-line bg-surface p-5">
        <div className="flex items-center gap-2">
          <Globe className="size-5 text-brand" aria-hidden />
          <h2 className="font-semibold">{t.settings.language}</h2>
        </div>
        <p className="mt-1 text-sm text-muted">{t.settings.languageHint}</p>

        <div
          role="radiogroup"
          aria-label={t.settings.language}
          className="mt-4 grid gap-2 sm:grid-cols-3"
        >
          {options.map((o) => {
            const active = preference === o.value;
            return (
              <button
                key={o.value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setPreference(o.value)}
                className={cn(
                  "flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium transition-colors",
                  active
                    ? "border-brand bg-brand-soft text-brand"
                    : "border-line hover:bg-line/40",
                )}
              >
                {o.value === "system" && (
                  <Monitor className="size-4" aria-hidden />
                )}
                {o.label}
              </button>
            );
          })}
        </div>
      </section>

      {profile && <BlockedList />}

      {profile && <DeleteAccount profile={profile} />}
    </div>
  );
}
