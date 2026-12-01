import { LegalPage, legalMetadata } from "@/features/legal/legal-page";

export const generateMetadata = () => legalMetadata("cookies");

export default function CookiesPage() {
  return <LegalPage id="cookies" />;
}
