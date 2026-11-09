"use client";

import { useConfirm } from "@/components/ui/confirm-dialog";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { onSnapshot } from "firebase/firestore";
import { Crown, ShieldCheck, ShieldOff, Trash2, UserMinus } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { useRouter } from "next/navigation";
import { InviteCard } from "@/components/groups/invite-card";
import { JoinRequests } from "@/components/groups/join-requests";
import { JoinSettings } from "@/components/groups/join-settings";
import { authErrorMessage } from "@/lib/auth-errors";
import { checkText } from "@/lib/moderation/word-filter";
import {
  deleteGroup,
  membersQuery,
  removeMember,
  renameGroup,
  setGroupAdmin,
  setGroupDescription,
} from "@/lib/groups";
import { PhotoPicker } from "@/components/groups/photo-picker";
import { useUserMeta } from "@/lib/user-photos";
import type { Group, UserProfile } from "@/lib/types";
import { Avatar } from "@/components/ui/avatar";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

const MAX_ADMINS = 10;

/** Üye listesi; kurucu yönetici atar, üye çıkarır ve grubun adını değiştirir. */
export function MembersPanel({
  group,
  profile,
}: {
  group: Group;
  profile: UserProfile;
}) {
  const { t } = useI18n();
  const confirm = useConfirm();
  const m = t.groups.roles;
  const owner = group.ownerId === profile.uid;
  const router = useRouter();
  const admins = group.adminIds ?? [];
  const [name, setName] = useState(group.name);
  const [desc, setDesc] = useState(group.description ?? "");
  const [status, setStatus] = useState<{
    tone: "danger" | "success";
    text: string;
  } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  // Üyeler: groups/{id}/members alt koleksiyonu (katılma sırasıyla)
  const [memberIds, setMemberIds] = useState<string[]>([]);
  useEffect(
    () =>
      onSnapshot(
        membersQuery(group.id),
        (s) => setMemberIds(s.docs.map((d) => d.id)),
        (err) => setStatus({ tone: "danger", text: authErrorMessage(err, t) }),
      ),
    [group.id, t],
  );

  // Sıra: kurucu, yöneticiler, sonra üyeler
  const rank = (uid: string) =>
    uid === group.ownerId ? 0 : admins.includes(uid) ? 1 : 2;
  const members = [...memberIds].sort((a, b) => rank(a) - rank(b));

  async function run(id: string, fn: () => Promise<void>) {
    setBusy(id);
    setStatus(null);
    try {
      await fn();
    } catch (err) {
      setStatus({ tone: "danger", text: authErrorMessage(err, t) });
    } finally {
      setBusy(null);
    }
  }

  async function onRename(e: FormEvent) {
    e.preventDefault();
    const n = name.trim();
    if (n.length < 2 || n === group.name) return;
    if (!checkText(n).ok)
      return setStatus({ tone: "danger", text: t.moderation.blocked });
    await run("rename", async () => {
      await renameGroup(group.id, n);
      setStatus({ tone: "success", text: m.saved });
    });
  }

  async function onDescription(e: FormEvent) {
    e.preventDefault();
    if (!checkText(desc).ok)
      return setStatus({ tone: "danger", text: t.moderation.blocked });
    await run("desc", async () => {
      await setGroupDescription(group.id, desc);
      setStatus({ tone: "success", text: m.saved });
    });
  }

  async function onDeleteGroup() {
    const mg = t.groups.manage;
    if (
      !(await confirm({
        message: mg.deleteConfirm(group.name),
        confirmLabel: mg.deleteGroup,
      }))
    )
      return;
    await run("delete", async () => {
      await deleteGroup(group.id);
      router.replace("/groups");
    });
  }

  return (
    <div className="flex flex-1 flex-col gap-4 overflow-y-auto py-4">
      <JoinRequests group={group} profile={profile} />
      <InviteCard group={group} />
      {owner && <JoinSettings group={group} />}
      {owner && (
        <section className="flex flex-col gap-4 rounded-xl border border-line bg-surface p-4">
          <p className="text-sm font-semibold">{m.settings}</p>
          <div className="flex flex-col gap-1.5">
            <p className="text-xs font-medium text-muted">
              {t.groups.photo.label}
            </p>
            <PhotoPicker
              groupId={group.id}
              photoURL={group.photoURL}
              kind={group.type}
            />
          </div>
          <form onSubmit={onRename} className="flex flex-col gap-1.5">
            <label
              htmlFor="group-name"
              className="text-xs font-medium text-muted"
            >
              {m.rename}
            </label>
            <div className="flex gap-2">
              <input
                id="group-name"
                value={name}
                maxLength={80}
                onChange={(e) => setName(e.target.value)}
                className="h-9 flex-1 rounded-lg border border-line bg-background px-3 text-sm outline-none focus:border-brand focus:bg-surface"
              />
              <Button
                type="submit"
                className="h-9 px-3 text-sm"
                disabled={
                  busy === "rename" ||
                  name.trim().length < 2 ||
                  name.trim() === group.name
                }
              >
                {m.renameSave}
              </Button>
            </div>
          </form>
          <form onSubmit={onDescription} className="flex flex-col gap-1.5">
            <label
              htmlFor="group-desc"
              className="text-xs font-medium text-muted"
            >
              {t.groups.descriptionLabel}
            </label>
            <textarea
              id="group-desc"
              value={desc}
              maxLength={300}
              rows={3}
              placeholder={t.groups.descriptionPlaceholder}
              onChange={(e) => setDesc(e.target.value)}
              className="resize-none rounded-lg border border-line bg-background px-3 py-2 text-sm outline-none focus:border-brand focus:bg-surface"
            />
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-muted">{desc.length}/300</span>
              <Button
                type="submit"
                className="h-8 px-3 text-sm"
                disabled={
                  busy === "desc" || desc.trim() === (group.description ?? "")
                }
              >
                {t.groups.descriptionSave}
              </Button>
            </div>
          </form>
          <p className="text-xs text-muted">{m.adminHint}</p>
        </section>
      )}

      {status && <Alert tone={status.tone}>{status.text}</Alert>}

      <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
        {members.map((uid) => (
          <MemberRow
            key={uid}
            uid={uid}
            role={rank(uid)}
            me={uid === profile.uid}
            canManage={owner && uid !== group.ownerId}
            busy={busy === uid}
            onToggleAdmin={() => {
              const isAdm = admins.includes(uid);
              if (!isAdm && admins.length >= MAX_ADMINS)
                return setStatus({ tone: "danger", text: m.maxAdmins });
              void run(uid, () => setGroupAdmin(group.id, uid, !isAdm));
            }}
            onKick={async (displayName) => {
              if (
                !(await confirm({
                  message: m.kickConfirm(displayName),
                  confirmLabel: m.kick,
                }))
              )
                return;
              void run(uid, () => removeMember(group.id, uid));
            }}
          />
        ))}
      </ul>

      {owner && (
        <section className="flex flex-col gap-2 rounded-xl border border-danger/30 bg-danger/5 p-4">
          <p className="text-sm font-semibold text-danger">
            {t.groups.manage.danger}
          </p>
          <p className="text-xs text-muted">{t.groups.manage.deleteHint}</p>
          <button
            type="button"
            disabled={busy === "delete"}
            onClick={onDeleteGroup}
            className="flex items-center gap-1.5 self-start rounded-lg bg-danger px-3 py-1.5 text-sm font-semibold text-white hover:bg-danger/90 disabled:opacity-50"
          >
            <Trash2 className="size-4" aria-hidden />
            {t.groups.manage.deleteGroup}
          </button>
        </section>
      )}
    </div>
  );
}

function MemberRow({
  uid,
  role,
  me,
  canManage,
  busy,
  onToggleAdmin,
  onKick,
}: {
  uid: string;
  role: number;
  me: boolean;
  canManage: boolean;
  busy: boolean;
  onToggleAdmin: () => void;
  onKick: (name: string) => void;
}) {
  const { t } = useI18n();
  const m = t.groups.roles;
  const meta = useUserMeta(uid);
  const name = meta.displayName ?? "…";

  return (
    <li className="flex flex-wrap items-center gap-3 px-3 py-2.5">
      <Link href={`/profile/${uid}`} className="shrink-0">
        <Avatar name={name} src={meta.photoURL} className="size-9 text-xs" />
      </Link>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 text-sm">
          <Link
            href={`/profile/${uid}`}
            className="truncate font-semibold hover:text-brand hover:underline"
          >
            {name}
          </Link>
          {me && <span className="text-xs text-muted">({m.you})</span>}
        </p>
        {meta.headline && (
          <p className="truncate text-xs text-muted">{meta.headline}</p>
        )}
      </div>
      <span
        className={cn(
          "flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold",
          role === 0
            ? "bg-accent-soft text-foreground"
            : role === 1
              ? "bg-brand-soft text-brand"
              : "bg-line/60 text-muted",
        )}
      >
        {role === 0 && <Crown className="size-3" aria-hidden />}
        {role === 1 && <ShieldCheck className="size-3" aria-hidden />}
        {role === 0 ? m.founder : role === 1 ? m.admin : m.member}
      </span>
      {canManage && (
        <div className="flex gap-1">
          <button
            type="button"
            disabled={busy}
            onClick={onToggleAdmin}
            title={role === 1 ? m.removeAdmin : m.makeAdmin}
            className="flex items-center gap-1 rounded-lg border border-line px-2 py-1 text-xs font-medium hover:bg-line/40 disabled:opacity-50"
          >
            {role === 1 ? (
              <ShieldOff className="size-3.5" aria-hidden />
            ) : (
              <ShieldCheck className="size-3.5" aria-hidden />
            )}
            <span className="hidden sm:inline">
              {role === 1 ? m.removeAdmin : m.makeAdmin}
            </span>
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => onKick(name)}
            title={m.kick}
            aria-label={m.kick}
            className="grid size-7 place-items-center rounded-lg border border-danger/30 text-danger hover:bg-danger/10 disabled:opacity-50"
          >
            <UserMinus className="size-3.5" aria-hidden />
          </button>
        </div>
      )}
    </li>
  );
}
