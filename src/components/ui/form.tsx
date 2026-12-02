import { cn } from "@/lib/utils";

export function Label({ className, ...props }: React.ComponentProps<"label">) {
  return <label className={cn("text-sm font-medium text-slate-800", className)} {...props} />;
}

export function Input({ className, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      className={cn(
        "h-11 w-full rounded-[var(--radius-control)] border border-slate-300 bg-white px-3 text-base text-slate-900 shadow-xs transition-[border-color,box-shadow] duration-200 placeholder:text-slate-400 hover:border-slate-400 focus:border-gold-500 focus:outline-none focus:ring-2 focus:ring-gold-500/20 aria-invalid:border-red-500 disabled:bg-slate-50 sm:text-sm",
        className,
      )}
      {...props}
    />
  );
}

const controlClass =
  "w-full rounded-[var(--radius-control)] border border-slate-300 bg-white px-3 text-base text-slate-900 shadow-xs transition-[border-color,box-shadow] duration-200 placeholder:text-slate-400 hover:border-slate-400 focus:border-gold-500 focus:outline-none focus:ring-2 focus:ring-gold-500/20 aria-invalid:border-red-500 disabled:bg-slate-50 disabled:text-slate-600 sm:text-sm";

export function Select({ className, ...props }: React.ComponentProps<"select">) {
  return <select className={cn(controlClass, "h-11 pe-8", className)} {...props} />;
}

export function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return <textarea className={cn(controlClass, "min-h-24 py-2", className)} {...props} />;
}

export function CheckboxField({
  name,
  label,
  hint,
  defaultChecked,
  value,
  disabled,
}: {
  name: string;
  label: string;
  hint?: string;
  defaultChecked?: boolean;
  value?: string;
  disabled?: boolean;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-[var(--radius-control)] border border-slate-200 bg-white px-3 py-2.5 has-checked:border-gold-300 has-checked:bg-gold-50/60 has-disabled:cursor-default">
      <input
        type="checkbox"
        name={name}
        value={value}
        defaultChecked={defaultChecked}
        disabled={disabled}
        className="mt-0.5 size-4 shrink-0 accent-gold-600"
      />
      <span className="flex flex-col">
        <span className="text-sm font-medium text-slate-800">{label}</span>
        {hint && <span className="text-xs text-slate-500">{hint}</span>}
      </span>
    </label>
  );
}

/** Label + control + hint/error, wired for screen readers. */
export function Field({
  id,
  label,
  hint,
  error,
  children,
  className,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="animate-feedback text-sm text-red-700">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-sm text-slate-500">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function Alert({
  tone = "error",
  className,
  children,
}: {
  tone?: "error" | "success" | "info" | "warning";
  className?: string;
  children: React.ReactNode;
}) {
  const tones = {
    error: "border-red-200 bg-red-50 text-red-800",
    success: "border-emerald-200 bg-emerald-50 text-emerald-800",
    info: "border-gold-200 bg-gold-50 text-gold-900",
    warning: "border-amber-200 bg-amber-50 text-amber-900",
  };
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn("animate-feedback rounded-[var(--radius-control)] border px-3 py-2.5 text-sm", tones[tone], className)}
    >
      {children}
    </div>
  );
}
