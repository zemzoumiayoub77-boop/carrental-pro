import { pageMetadata } from "@/features/public/page-meta";
import { LegalPage } from "@/features/public/components/legal-page";

export const generateMetadata = () => pageMetadata("/privacy", "legal.privacy.title", "legal.privacy.metaDescription");

export default function PrivacyPage() {
  return <LegalPage doc="privacy" sections={["s1", "s2", "s3", "s4", "s5", "s6"]} />;
}
