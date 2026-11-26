import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
type ButtonSize = "sm" | "md" | "icon";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "border border-[var(--fd-accent-border)] bg-[var(--fd-accent-soft)] text-zinc-50 backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] hover:brightness-115",
  secondary:
    "border border-white/[0.10] bg-white/[0.06] text-zinc-100 backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] hover:border-white/[0.16] hover:bg-white/[0.10]",
  ghost:
    "border border-transparent bg-transparent text-zinc-300/80 hover:bg-white/[0.07] hover:text-zinc-50",
  danger:
    "border border-red-400/30 bg-red-500/15 text-red-200 backdrop-blur-md hover:border-red-400/50 hover:bg-red-500/25",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "h-8 px-2.5 text-xs",
  md: "h-9 px-3.5 text-sm",
  icon: "h-8 w-8 p-0 justify-center",
};

export function Button({
  className,
  variant = "secondary",
  size = "md",
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-lg font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fd-accent)] disabled:pointer-events-none disabled:opacity-45 cursor-pointer",
        variantClasses[variant],
        sizeClasses[size],
        className
      )}
      {...props}
    />
  );
}
