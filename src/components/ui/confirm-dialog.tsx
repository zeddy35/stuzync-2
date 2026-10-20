"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AlertTriangle, HelpCircle } from "lucide-react";
import { useI18n } from "@/i18n/provider";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

export interface ConfirmOptions {
  message: string;
  title?: string;
  confirmLabel?: string;
  /** Silme, kısıtlama gibi geri alınamayan işlemler (varsayılan: true) */
  danger?: boolean;
}

type ConfirmFn = (o: ConfirmOptions | string) => Promise<boolean>;
const Ctx = createContext<ConfirmFn>(async () => false);

/** Tarayıcının çirkin confirm() kutusu yerine StuZync tasarımlı onay penceresi. */
export const useConfirm = () => useContext(Ctx);

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<
    (ConfirmOptions & { resolve: (v: boolean) => void }) | null
  >(null);

  const confirm = useCallback<ConfirmFn>(
    (o) =>
      new Promise<boolean>((resolve) =>
        setState({ ...(typeof o === "string" ? { message: o } : o), resolve }),
      ),
    [],
  );

  function close(v: boolean) {
    state?.resolve(v);
    setState(null);
  }

  return (
    <Ctx.Provider value={confirm}>
      {children}
      {state && <Dialog opts={state} onClose={close} />}
    </Ctx.Provider>
  );
}

function Dialog({
  opts,
  onClose,
}: {
  opts: ConfirmOptions;
  onClose: (v: boolean) => void;
}) {
  const { t } = useI18n();
  const danger = opts.danger ?? true;
  const cancelRef = useRef<HTMLButtonElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    cancelRef.current?.focus();
    requestAnimationFrame(() => setShown(true));
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose(false);
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const Icon = danger ? AlertTriangle : HelpCircle;

  return (
    <div
      className={cn(
        "fixed inset-0 z-50 grid place-items-end bg-foreground/40 p-3 backdrop-blur-[2px] transition-opacity duration-150 sm:place-items-center",
        shown ? "opacity-100" : "opacity-0",
      )}
      onMouseDown={(e) => e.target === e.currentTarget && onClose(false)}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-message"
        className={cn(
          "w-full max-w-sm rounded-2xl border border-line bg-surface p-5 shadow-2xl transition-transform duration-150",
          shown ? "translate-y-0 scale-100" : "translate-y-2 scale-[0.98]",
        )}
      >
        <div className="flex gap-3">
          <span
            className={cn(
              "grid size-10 shrink-0 place-items-center rounded-xl",
              danger ? "bg-danger/10 text-danger" : "bg-brand-soft text-brand",
            )}
          >
            <Icon className="size-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <h2 id="confirm-title" className="font-semibold">
              {opts.title ?? t.common.confirmTitle}
            </h2>
            <p id="confirm-message" className="mt-1 text-sm text-muted">
              {opts.message}
            </p>
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button
            ref={cancelRef}
            variant="secondary"
            className="h-9 px-4"
            onClick={() => onClose(false)}
          >
            {t.common.cancel}
          </Button>
          <Button
            className={cn(
              "h-9 px-4",
              danger && "bg-danger hover:bg-danger/90 disabled:bg-danger/50",
            )}
            onClick={() => onClose(true)}
          >
            {opts.confirmLabel ??
              (danger ? t.common.confirmDelete : t.common.confirmYes)}
          </Button>
        </div>
      </div>
    </div>
  );
}
