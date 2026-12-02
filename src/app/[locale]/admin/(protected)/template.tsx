/** Re-mounted on every navigation: short page entrance in the staff area (CSS only). */
export default function AdminTemplate({ children }: { children: React.ReactNode }) {
  return <div className="animate-page">{children}</div>;
}
