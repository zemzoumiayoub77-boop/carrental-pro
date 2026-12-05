import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadContract } from "./queries";

/**
 * Customer view from a WhatsApp share link: null when the token is invalid or
 * expired. The privileged client is used only after contract_id_by_token()
 * validated the token (hash + expiry), and only for that one contract.
 */
export async function getSharedContract(token: string) {
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(token)) return null;
  const db = createAdminClient();
  const { data: id } = await db.rpc("contract_id_by_token", { p_token: token });
  if (!id) return null;
  return loadContract(db, id);
}
