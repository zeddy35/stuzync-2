"use client";

import { checkText } from "@/lib/moderation/word-filter";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createGroup } from "@/lib/groups";
import { useI18n } from "@/i18n/provider";
import { authErrorMessage } from "@/lib/auth-errors";
import type { GroupType, UserProfile } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Alert } from "@/components/ui/alert";
import { cn } from "@/lib/cn";

export function CreateGroupForm({
  profile,
  onDone,
}: {
  profile: UserProfile;
  onDone?: () => void;
}) {
  const router = useRouter();
  const { t } = useI18n();
  const c = t.groups.create;
  const [name, setName] = useState("");
  const [type, setType] = useState<GroupType>("class");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const clean = name.trim();
    if (clean.length < 2 || clean.length > 80) return setError(c.errName);
    if (!checkText(clean).ok) return setError(t.moderation.blocked);
    setBusy(true);
    try {
      const id = await createGroup(profile, clean, type);
      onDone?.();
      router.push(`/groups/${id}`);
    } catch (err) {
      setError(authErrorMessage(err, t));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <fieldset className="grid grid-cols-2 gap-2">
        <legend className="mb-1.5 text-sm font-medium">{c.typeLegend}</legend>
        {(["class", "community"] as GroupType[]).map((gt) => (
          <label
            key={gt}
            className={cn(
              "cursor-pointer rounded-xl border px-3 py-2.5 text-center text-sm font-medium transition-colors",
              type === gt
                ? "border-brand bg-brand-soft text-brand"
                : "border-line bg-surface hover:bg-line/40",
            )}
          >
            <input
              type="radio"
              name="type"
              value={gt}
              checked={type === gt}
              onChange={() => setType(gt)}
              className="sr-only"
            />
            {t.groups.type[gt]}
          </label>
        ))}
      </fieldset>

      <Field
        label={c.nameLabel}
        placeholder={
          type === "class" ? c.namePlaceholderClass : c.namePlaceholderCommunity
        }
        value={name}
        onChange={(e) => setName(e.target.value)}
        maxLength={80}
        autoFocus
      />

      {error && <Alert>{error}</Alert>}

      <Button type="submit" disabled={busy}>
        {busy ? c.submitting : c.submit}
      </Button>
    </form>
  );
}
