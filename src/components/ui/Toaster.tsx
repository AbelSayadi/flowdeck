import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { useToastStore } from "@/stores/useToastStore";

export function Toaster() {
  const toasts = useToastStore((s) => s.toasts);
  const dismiss = useToastStore((s) => s.dismiss);

  if (toasts.length === 0) return null;

  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-80 flex-col gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={cn(
            "fd-glass-dialog pointer-events-auto flex items-center justify-between gap-2.5 rounded-xl px-3.5 py-2.5 text-xs text-zinc-100",
            t.variant === "success" && "border-emerald-400/35",
            t.variant === "error" && "border-red-400/35"
          )}
        >
          <span className="flex items-center gap-2">
            {t.variant === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            ) : t.variant === "error" ? (
              <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
            ) : (
              <Info className="h-4 w-4 shrink-0 text-[var(--fd-accent)]" />
            )}
            <span>{t.message}</span>
          </span>
          <button
            type="button"
            onClick={() => dismiss(t.id)}
            className="text-zinc-500 hover:text-zinc-200 cursor-pointer"
            aria-label="Dismiss notification"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
