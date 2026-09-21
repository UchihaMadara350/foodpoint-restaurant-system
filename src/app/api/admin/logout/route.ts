import { ok, handle } from "@/lib/api-helpers";
import { getAdminSession } from "@/lib/admin-auth";

export const POST = handle(async () => {
  const session = await getAdminSession();
  session.destroy();
  return ok({ loggedOut: true });
});
