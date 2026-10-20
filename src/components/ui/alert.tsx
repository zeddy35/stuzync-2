import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export function Alert({
  tone = "danger",
  children,
}: {
  tone?: "danger" | "info" | "success";
  children: ReactNode;
}) {
  const tones = {
    danger: "border-danger/30 bg-danger/10 text-danger",
    info: "border-brand/30 bg-brand/10 text-brand-dark",
    success: "border-success/30 bg-success/10 text-success",
  };
  return (
    <div role="alert" className={cn("rounded-xl border px-4 py-3 text-sm", tones[tone])}>
      {children}
    </div>
  );
}
