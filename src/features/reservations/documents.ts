import "server-only";
import { createClient } from "@/lib/supabase/server";
import type { DocumentType } from "@/types/database";

export const CUSTOMER_DOCUMENTS_BUCKET = "customer-documents";

/** The 4 photos asked at the counter: ID card and driving licence, front and back. */
export const DOCUMENT_SLOTS = [
  { type: "national_id", side: "front" },
  { type: "national_id", side: "back" },
  { type: "driver_license", side: "front" },
  { type: "driver_license", side: "back" },
] as const satisfies readonly { type: DocumentType; side: "front" | "back" }[];

export type CustomerDocumentView = {
  id: string;
  type: DocumentType;
  side: "front" | "back" | null;
  url: string | null;
  createdAt: string;
};

/**
 * Documents of a customer with 5-minute signed URLs (private bucket, staff only:
 * a URL copied out of the page stops working shortly after).
 */
export async function getCustomerDocuments(customerId: string): Promise<CustomerDocumentView[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("customer_documents")
    .select("id, type, side, storage_path, created_at")
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false });
  if (error) throw new Error(`getCustomerDocuments: ${error.message}`);
  const rows = data ?? [];
  if (rows.length === 0) return [];
  const { data: signed } = await supabase.storage
    .from(CUSTOMER_DOCUMENTS_BUCKET)
    .createSignedUrls(rows.map((r) => r.storage_path), 300);
  const urls = new Map((signed ?? []).map((s) => [s.path, s.signedUrl]));
  return rows.map((r) => ({ id: r.id, type: r.type, side: r.side, url: urls.get(r.storage_path) ?? null, createdAt: r.created_at }));
}
