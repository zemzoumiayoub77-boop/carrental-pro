/**
 * Structured data for search engines. Content is serialised with
 * JSON.stringify and "<" is escaped, so data from the database can never
 * close the script tag (XSS-safe).
 */
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  const json = JSON.stringify(data).replace(/</g, "\\u003c");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
