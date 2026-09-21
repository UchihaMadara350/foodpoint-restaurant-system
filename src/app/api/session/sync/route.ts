import { ok, handle } from "@/lib/api-helpers";
import { getCustomerSession } from "@/lib/customer-session";
import { sessionSignature } from "@/lib/session-sync";

// Tiny change signature for the customer's active table session.
// Clients poll this cheap endpoint and only refetch the full session/bill
// when the signature changed — no constant reloading, no UI flicker.
export const GET = handle(async () => {
  const session = await getCustomerSession();
  if (!session) return ok({ active: false, signature: null as string | null });
  const signature = await sessionSignature(session.id);
  return ok({ active: true, signature });
});
