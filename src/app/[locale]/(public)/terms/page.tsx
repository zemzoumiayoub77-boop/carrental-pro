import { LegalPage, legalMetadata } from "@/features/legal/legal-page";

export const generateMetadata = () => legalMetadata("rental");

export default function TermsPage() {
  return <LegalPage id="rental" />;
}
