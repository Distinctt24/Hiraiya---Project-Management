import {
  forwardRef,
  type InputHTMLAttributes,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { cn } from "@/lib/utils/cn";

const BASE_FIELD_CLASS =
  "w-full rounded-lg border border-border-strong bg-surface-card px-3 py-2 text-sm text-text-primary placeholder:text-text-muted/70 transition-colors focus:border-brand-slate focus:outline-none focus:ring-2 focus:ring-brand-slate/20 disabled:cursor-not-allowed disabled:bg-brand-cream-subtle disabled:opacity-65";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { className, label, error, hint, id, ...props },
  ref
) {
  return (
    <div className="flex flex-col gap-1.5">
      {label ? (
        <label htmlFor={id} className="text-xs font-semibold uppercase tracking-wide text-brand-slate">
          {label}
        </label>
      ) : null}
      <input
        ref={ref}
        id={id}
        aria-invalid={error ? "true" : undefined}
        className={cn(
          BASE_FIELD_CLASS,
          "h-10",
          error && "border-red-600 focus:border-red-600 focus:ring-red-500/20",
          className
        )}
        {...props}
      />
      {error ? (
        <p className="text-xs font-medium text-red-700">{error}</p>
      ) : hint ? (
        <p className="text-xs text-text-muted">{hint}</p>
      ) : null}
    </div>
  );
});

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { className, label, error, hint, id, rows = 4, ...props },
  ref
) {
  return (
    <div className="flex flex-col gap-1.5">
      {label ? (
        <label htmlFor={id} className="text-xs font-semibold uppercase tracking-wide text-brand-slate">
          {label}
        </label>
      ) : null}
      <textarea
        ref={ref}
        id={id}
        rows={rows}
        aria-invalid={error ? "true" : undefined}
        className={cn(
          BASE_FIELD_CLASS,
          error && "border-red-600 focus:border-red-600 focus:ring-red-500/20",
          className
        )}
        {...props}
      />
      {error ? (
        <p className="text-xs font-medium text-red-700">{error}</p>
      ) : hint ? (
        <p className="text-xs text-text-muted">{hint}</p>
      ) : null}
    </div>
  );
});

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { className, label, error, hint, id, children, ...props },
  ref
) {
  return (
    <div className="flex flex-col gap-1.5">
      {label ? (
        <label htmlFor={id} className="text-xs font-semibold uppercase tracking-wide text-brand-slate">
          {label}
        </label>
      ) : null}
      <select
        ref={ref}
        id={id}
        aria-invalid={error ? "true" : undefined}
        className={cn(
          BASE_FIELD_CLASS,
          "h-10",
          error && "border-red-600 focus:border-red-600 focus:ring-red-500/20",
          className
        )}
        {...props}
      >
        {children}
      </select>
      {error ? (
        <p className="text-xs font-medium text-red-700">{error}</p>
      ) : hint ? (
        <p className="text-xs text-text-muted">{hint}</p>
      ) : null}
    </div>
  );
});
