import * as React from "react";
import { cn } from "@/lib/utils";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "default" | "secondary" | "outline" | "ghost" | "destructive" | "teal";
  size?: "sm" | "md" | "lg" | "icon";
}

const variantClasses: Record<NonNullable<ButtonProps["variant"]>, string> = {
  default:
    "bg-[#1F6E58] text-white shadow-sm hover:bg-[#195A48] active:scale-[0.99] dark:bg-emerald-600 dark:hover:bg-emerald-500",
  secondary:
    "bg-[#EFECE4] text-stone-900 hover:bg-[#E5E0D5] dark:bg-stone-800 dark:text-stone-100 dark:hover:bg-stone-700",
  outline:
    "border border-[#D8D1C5] bg-[#FFFDF9] text-stone-800 hover:bg-[#F5F1E8] dark:border-stone-700 dark:bg-[#191C1A] dark:text-stone-100 dark:hover:bg-stone-800",
  ghost:
    "bg-transparent text-stone-700 hover:bg-[#F2EFE8] dark:text-stone-300 dark:hover:bg-stone-800",
  destructive: "bg-rose-600 text-white hover:bg-rose-700",
  teal: "bg-[#C2592B] text-white hover:bg-[#A94B22] shadow-sm",
};

const sizeClasses: Record<NonNullable<ButtonProps["size"]>, string> = {
  sm: "h-9 px-3.5 text-sm rounded-lg",
  md: "h-10 px-4.5 py-2 text-sm font-medium rounded-xl",
  lg: "h-12 px-6 text-base font-semibold rounded-xl",
  icon: "h-10 w-10 rounded-xl flex items-center justify-center",
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "default", size = "md", type = "button", ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      className={cn(
        "inline-flex items-center justify-center gap-2 font-medium transition-all duration-150 disabled:pointer-events-none disabled:opacity-50",
        variantClasses[variant],
        sizeClasses[size],
        className
      )}
      {...props}
    />
  )
);
Button.displayName = "Button";
