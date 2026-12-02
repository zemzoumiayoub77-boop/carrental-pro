/**
 * Re-mounted on every navigation (unlike the layout): gives each page a short,
 * subtle entrance. Pure CSS, disabled for visitors who prefer reduced motion.
 */
export default function PublicTemplate({ children }: { children: React.ReactNode }) {
  return <div className="animate-page">{children}</div>;
}
