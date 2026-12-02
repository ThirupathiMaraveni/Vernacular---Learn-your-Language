import * as React from "react";
import { cn } from "@/lib/utils";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        "flex h-11 w-full rounded-xl border border-[#D8D1C5] bg-white px-3.5 py-2 text-base text-stone-900 placeholder:text-stone-400 focus:border-[#1F6E58] focus:outline-none focus:ring-2 focus:ring-[#1F6E58]/20 disabled:cursor-not-allowed disabled:opacity-50 dark:border-stone-700 dark:bg-[#141715] dark:text-stone-100 dark:placeholder:text-stone-500",
        className
      )}
      {...props}
    />
  )
);
Input.displayName = "Input";

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => (
    <textarea
      ref={ref}
      className={cn(
        "flex min-h-[120px] w-full rounded-xl border border-[#D8D1C5] bg-white px-4 py-3 text-base leading-relaxed text-stone-900 placeholder:text-stone-400 focus:border-[#1F6E58] focus:outline-none focus:ring-2 focus:ring-[#1F6E58]/20 disabled:cursor-not-allowed disabled:opacity-50 dark:border-stone-700 dark:bg-[#141715] dark:text-stone-100 dark:placeholder:text-stone-500",
        className
      )}
      {...props}
    />
  )
);
Textarea.displayName = "Textarea";

export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, children, ...props }, ref) => (
    <select
      ref={ref}
      className={cn(
        "flex h-11 w-full rounded-xl border border-[#D8D1C5] bg-white px-3.5 py-2 text-sm font-medium text-stone-900 focus:border-[#1F6E58] focus:outline-none focus:ring-2 focus:ring-[#1F6E58]/20 disabled:cursor-not-allowed disabled:opacity-50 dark:border-stone-700 dark:bg-[#141715] dark:text-stone-100",
        className
      )}
      {...props}
    >
      {children}
    </select>
  )
);
Select.displayName = "Select";
