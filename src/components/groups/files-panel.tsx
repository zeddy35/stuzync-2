"use client";

import { useConfirm } from "@/components/ui/confirm-dialog";
import { ReportButton } from "@/components/moderation/report-button";
import { checkText } from "@/lib/moderation/word-filter";
import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { onSnapshot } from "firebase/firestore";
import {
  FileArchive,
  FileImage,
  FileSpreadsheet,
  FileText,
  Presentation,
  Trash2,
  Upload,
  type LucideIcon,
} from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { authErrorMessage } from "@/lib/auth-errors";
import {
  ACCEPT_ATTR,
  deleteFile,
  filesQuery,
  formatBytes,
  openFile,
  toSharedFile,
  uploadFile,
  validateFile,
} from "@/lib/files";
import type { SharedFile, UserProfile } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";

function iconFor(type: string): LucideIcon {
  if (type.startsWith("image/")) return FileImage;
  if (type.includes("zip")) return FileArchive;
  if (type.includes("sheet") || type.includes("excel")) return FileSpreadsheet;
  if (type.includes("presentation") || type.includes("powerpoint"))
    return Presentation;
  return FileText;
}

export function FilesPanel({
  groupId,
  profile,
}: {
  groupId: string;
  profile: UserProfile;
}) {
  const { t, locale } = useI18n();
  const confirm = useConfirm();
  const f = t.groups.files;
  const [files, setFiles] = useState<SharedFile[] | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const dateFmt = useMemo(
    () => new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" }),
    [locale],
  );

  useEffect(() => {
    return onSnapshot(
      filesQuery(groupId),
      (s) => setFiles(s.docs.map(toSharedFile)),
      (err) => setError(authErrorMessage(err, t)),
    );
  }, [groupId, t]);

  async function onPick(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError(null);
    const invalid = validateFile(file);
    if (invalid) return setError(f[invalid]);
    if (!checkText(file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ")).ok)
      return setError(t.moderation.blocked);

    setProgress(0);
    try {
      await uploadFile(profile, groupId, file, setProgress);
    } catch (err) {
      setError(authErrorMessage(err, t));
    } finally {
      setProgress(null);
    }
  }

  async function onOpen(file: SharedFile) {
    setError(null);
    try {
      await openFile(file);
    } catch (err) {
      setError(authErrorMessage(err, t));
    }
  }

  async function onDelete(file: SharedFile) {
    if (!(await confirm(f.deleteConfirm(file.name)))) return;
    setError(null);
    try {
      await deleteFile(groupId, file);
    } catch (err) {
      setError(authErrorMessage(err, t));
    }
  }

  return (
    <div className="flex flex-1 flex-col gap-4 overflow-y-auto py-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted">{f.limits}</p>
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT_ATTR}
          className="sr-only"
          onChange={onPick}
          aria-label={f.upload}
        />
        <Button
          onClick={() => inputRef.current?.click()}
          disabled={progress !== null}
          className="h-10 px-4"
        >
          <Upload className="size-4" aria-hidden />
          {progress !== null ? f.uploading(progress) : f.upload}
        </Button>
      </div>

      {progress !== null && (
        <div
          className="h-1.5 overflow-hidden rounded-full bg-line"
          role="progressbar"
          aria-valuenow={progress}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="h-full bg-brand transition-all"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}

      {error && <Alert>{error}</Alert>}

      {files === null ? (
        <p className="text-sm text-muted">{t.common.loading}</p>
      ) : files.length === 0 ? (
        <p className="mt-10 text-center text-sm text-muted">{f.empty}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {files
            // Denetimi bitmemiş ya da reddedilmiş görselleri sadece yükleyen görür.
            .filter(
              (file) =>
                file.uploaderId === profile.uid ||
                file.moderation === "none" ||
                file.moderation === "approved" ||
                file.moderation === undefined,
            )
            .map((file) => {
              const Icon = iconFor(file.contentType);
              const date = file.createdAt?.toDate();
              const blocked =
                file.moderation === "pending" || file.moderation === "rejected";
              return (
                <li
                  key={file.id}
                  className="flex items-center gap-3 rounded-xl border border-line bg-surface p-3"
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-brand-soft">
                    <Icon className="size-5 text-brand" aria-hidden />
                  </span>
                  <button
                    type="button"
                    onClick={() => !blocked && onOpen(file)}
                    disabled={file.moderation === "rejected"}
                    className="min-w-0 flex-1 text-left disabled:cursor-not-allowed"
                    title={f.open}
                  >
                    <p className="truncate text-sm font-semibold hover:underline">
                      {file.name}
                    </p>
                    <p className="truncate text-xs text-muted">
                      {formatBytes(file.size, locale)} ·{" "}
                      {file.uploaderName || t.common.deletedUser}
                      {date ? ` · ${dateFmt.format(date)}` : ""}
                    </p>
                    {file.moderation === "pending" && (
                      <p className="mt-0.5 text-xs font-medium text-brand">
                        {t.moderation.imagePending}
                      </p>
                    )}
                    {file.moderation === "rejected" && (
                      <p className="mt-0.5 text-xs font-medium text-danger">
                        {t.moderation.imageRejected}
                      </p>
                    )}
                  </button>
                  <ReportButton
                    compact
                    target={{
                      type: "file",
                      path: `groups/${groupId}/files/${file.id}`,
                      authorId: file.uploaderId,
                    }}
                  />
                  {file.uploaderId === profile.uid && (
                    <button
                      type="button"
                      onClick={() => onDelete(file)}
                      className="grid size-9 shrink-0 place-items-center rounded-lg text-muted hover:bg-danger/10 hover:text-danger"
                      aria-label={f.delete}
                    >
                      <Trash2 className="size-4" aria-hidden />
                    </button>
                  )}
                </li>
              );
            })}
        </ul>
      )}
    </div>
  );
}
