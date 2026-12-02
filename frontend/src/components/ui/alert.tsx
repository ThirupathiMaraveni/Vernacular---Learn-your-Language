import * as React from "react";
import { cn } from "@/lib/utils";

export const Alert: React.FC<
  React.HTMLAttributes<HTMLDivElement> & { variant?: "info" | "warning" | "error" | "success" }
> = ({ className, variant = "info", ...props }) => {
  const styles = {
    info: "border-blue-200 bg-blue-50/90 text-blue-900",
    warning: "border-amber-300 bg-amber-50/90 text-amber-950",
    error: "border-rose-300 bg-rose-50/90 text-rose-950",
    success: "border-emerald-200 bg-emerald-50/90 text-emerald-950",
  };
  return (
    <div
      role="alert"
      className={cn("rounded-xl border px-4 py-3 text-sm leading-relaxed", styles[variant], className)}
      {...props}
    />
  );
};

export const Progress: React.FC<{ value: number; className?: string; barClassName?: string }> = ({
  value,
  className,
  barClassName,
}) => {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div className={cn("h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800", className)}>
      <div
        className={cn("h-full rounded-full bg-indigo-600 transition-all duration-300", barClassName)}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
};
