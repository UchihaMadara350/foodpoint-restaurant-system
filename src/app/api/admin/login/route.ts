import { z } from "zod";
import { db } from "@/lib/db";
import { ok, err, handle } from "@/lib/api-helpers";
import { getAdminSession } from "@/lib/admin-auth";
import { verifyPassword } from "@/lib/password";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const POST = handle(async (req: Request) => {
  const { email, password } = loginSchema.parse(await req.json());
  const admin = await db.admin.findUnique({ where: { email: email.toLowerCase() } });
  if (!admin || !(await verifyPassword(password, admin.passwordHash))) {
    return err("Invalid email or password.", 401);
  }
  const session = await getAdminSession();
  session.adminId = admin.id;
  session.email = admin.email;
  session.name = admin.name;
  await session.save();
  return ok({ admin: { id: admin.id, email: admin.email, name: admin.name } });
});
