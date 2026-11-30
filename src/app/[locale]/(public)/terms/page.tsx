import { pageMetadata } from "@/features/public/page-meta";
import { LegalPage } from "@/features/public/components/legal-page";

export const generateMetadata = () => pageMetadata("/terms", "legal.terms.title", "legal.terms.metaDescription");

export default function TermsPage() {
  return <LegalPage doc="terms" sections={["s1", "s2", "s3", "s4", "s5", "s6", "s7", "s8"]} />;
}
