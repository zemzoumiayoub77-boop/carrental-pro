import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

/** Previous / next pagination for server-rendered lists. */
export function Pager({
  page,
  pages,
  href,
  labels,
}: {
  page: number;
  pages: number;
  href: (page: number) => string;
  labels: { previous: string; next: string; status: string };
}) {
  if (pages <= 1) return null;
  return (
    <nav className="flex items-center justify-between text-sm" aria-label={labels.status}>
      {page > 1 ? (
        <Link href={href(page - 1)} className={buttonVariants({ variant: "secondary", size: "sm" })}>
          {labels.previous}
        </Link>
      ) : (
        <span />
      )}
      <span className="text-muted">{labels.status}</span>
      {page < pages ? (
        <Link href={href(page + 1)} className={buttonVariants({ variant: "secondary", size: "sm" })}>
          {labels.next}
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}
