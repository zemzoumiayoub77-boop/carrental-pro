"use client";

import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";
import { Button } from "./button";

/**
 * Submit button that asks for confirmation in plain language first.
 * Used for destructive or hard-to-undo actions (archive, delete).
 */
export function ConfirmSubmit({
  children,
  confirm,
  variant = "secondary",
  size = "sm",
  className,
  ariaLabel,
}: {
  children: React.ReactNode;
  confirm: string;
  variant?: React.ComponentProps<typeof Button>["variant"];
  size?: React.ComponentProps<typeof Button>["size"];
  className?: string;
  ariaLabel?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <Button
      type="submit"
      variant={variant}
      size={size}
      className={className}
      disabled={pending}
      aria-label={ariaLabel}
      title={ariaLabel}
      onClick={(e) => {
        if (!window.confirm(confirm)) e.preventDefault();
      }}
    >
      {pending ? <Loader2 aria-hidden className="animate-spin" /> : children}
    </Button>
  );
}
