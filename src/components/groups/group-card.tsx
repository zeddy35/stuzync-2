"use client";

import Link from "next/link";
import { GroupAvatar } from "@/components/groups/group-avatar";
import { useI18n } from "@/i18n/provider";
import type { Group } from "@/lib/types";

export function GroupCard({
  group,
  action,
}: {
  group: Group;
  action?: React.ReactNode;
}) {
  const { t } = useI18n();
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-line bg-surface p-4">
      <GroupAvatar src={group.photoURL} kind={group.type} className="size-11" />
      <Link href={`/groups/${group.id}`} className="min-w-0 flex-1">
        <p className="truncate font-semibold hover:underline">{group.name}</p>
        <p className="text-xs text-muted">
          {t.groups.type[group.type]} ·{" "}
          {t.groups.members(group.memberIds.length)}
        </p>
        {group.description && (
          <p className="mt-0.5 line-clamp-1 text-xs text-muted">
            {group.description}
          </p>
        )}
      </Link>
      {action}
    </div>
  );
}
