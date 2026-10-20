"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Check, Copy, Download, QrCode } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { groupInviteUrl } from "@/lib/groups";
import type { Group } from "@/lib/types";

/** Topluluğun davet linki ve QR kodu (marka renklerinde). */
export function InviteCard({ group }: { group: Group }) {
  const { t } = useI18n();
  const m = t.groups.manage;
  const url = groupInviteUrl(group.id);
  const [qr, setQr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    void QRCode.toDataURL(url, {
      width: 512,
      margin: 2,
      errorCorrectionLevel: "M",
      color: { dark: "#0f766e", light: "#ffffff" },
    }).then(setQr);
  }, [url]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Pano izni yoksa kullanıcı linki elle seçebilir
    }
  }

  const fileName = `stuzync-${group.name.toLocaleLowerCase("tr").replace(/[^a-z0-9ğüşıöç]+/gi, "-")}-qr.png`;

  return (
    <section className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-4">
      <p className="flex items-center gap-2 text-sm font-semibold">
        <QrCode className="size-4 text-brand" aria-hidden />
        {m.invite}
      </p>
      <p className="text-xs text-muted">{m.inviteHint}</p>
      <div className="flex flex-wrap items-center gap-4">
        <div className="grid size-32 shrink-0 place-items-center overflow-hidden rounded-xl border border-line bg-white">
          {qr ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={qr} alt={m.invite} className="size-full" />
          ) : (
            <span className="text-xs text-muted">{t.common.loading}</span>
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <input
            readOnly
            value={url}
            onFocus={(e) => e.currentTarget.select()}
            className="h-9 w-full rounded-lg border border-line bg-background px-3 font-mono text-xs outline-none"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={copy}
              className="flex items-center gap-1.5 rounded-lg bg-brand px-3 py-1.5 text-xs font-semibold text-brand-foreground hover:bg-brand-dark"
            >
              {copied ? (
                <Check className="size-3.5" aria-hidden />
              ) : (
                <Copy className="size-3.5" aria-hidden />
              )}
              {copied ? m.copied : m.copy}
            </button>
            {qr && (
              <a
                href={qr}
                download={fileName}
                className="flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-xs font-medium hover:bg-line/40"
              >
                <Download className="size-3.5" aria-hidden />
                {m.downloadQr}
              </a>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
