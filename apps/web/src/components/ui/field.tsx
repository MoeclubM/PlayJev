import type { HTMLAttributes, InputHTMLAttributes, TextareaHTMLAttributes, LabelHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const fieldBase =
  "w-full rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 disabled:opacity-50";

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(fieldBase, className)} {...props} />;
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(fieldBase, "resize-y leading-relaxed", className)} {...props} />;
}

export function Label({ className, ...props }: LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn("text-xs font-medium text-zinc-500 dark:text-zinc-400", className)} {...props} />;
}

export function Badge({
  className,
  tone = "zinc",
  ...props
}: { tone?: "zinc" | "indigo" | "emerald" | "amber" | "red" | "sky" } & HTMLAttributes<HTMLSpanElement>) {
  const tones: Record<string, string> = {
    zinc: "bg-zinc-200 dark:bg-zinc-700 text-zinc-700 dark:text-zinc-200",
    indigo: "bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300",
    emerald: "bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-400",
    amber: "bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-300",
    red: "bg-red-100 dark:bg-red-900/50 text-red-700 dark:text-red-400",
    sky: "bg-sky-100 dark:bg-sky-900/50 text-sky-700 dark:text-sky-300",
  };
  return (
    <span
      className={cn("inline-flex items-center rounded px-1.5 py-0.5 text-[11px] font-medium", tones[tone], className)}
      {...props}
    />
  );
}
