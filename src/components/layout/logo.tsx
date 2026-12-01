import Image from "next/image";
import { site } from "@/config/site";
import { cn } from "@/lib/utils";

/**
 * Official Hidaya Prestige Car logo (generated from the original artwork by
 * scripts/brand/build-logo.mjs). Only the height is set; width follows the
 * intrinsic ratio, so the logo is never distorted.
 *  - gold  : default, readable on white and on black
 *  - white : on photos / very dark busy backgrounds
 *  - ink   : monochrome on light backgrounds
 */
export function Logo({
  variant = "gold",
  className,
  priority = false,
}: {
  variant?: "gold" | "white" | "ink";
  className?: string;
  priority?: boolean;
}) {
  const logo = site.logo[variant];
  return (
    <Image
      src={logo.src}
      width={logo.width}
      height={logo.height}
      alt={site.name}
      priority={priority}
      sizes="240px"
      className={cn("h-9 w-auto select-none", className)}
    />
  );
}
