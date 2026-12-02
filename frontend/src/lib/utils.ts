import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatPct(score: number | null | undefined): string {
  if (score === null || score === undefined || Number.isNaN(score)) {
    return "Unavailable";
  }
  const normalized = score <= 1 ? score * 100 : score;
  return `${Math.round(normalized)}%`;
}

export function formatDateShort(iso: string | null | undefined): string {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}
