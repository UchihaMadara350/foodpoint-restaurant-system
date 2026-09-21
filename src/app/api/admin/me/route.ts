import { ok, handle } from "@/lib/api-helpers";
import { currentAdmin } from "@/lib/admin-auth";

export const GET = handle(async () => {
  const admin = await currentAdmin();
  if (!admin) return ok({ admin: null });
  return ok({ admin });
});
