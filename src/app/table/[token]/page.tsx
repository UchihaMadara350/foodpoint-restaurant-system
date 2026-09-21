import { redirect } from "next/navigation";

/**
 * Legacy table-QR path. QR codes generated before the fix encoded
 * /table/<token>; the live entry route is /t/<token>. Redirect so any
 * already-downloaded or printed QRs keep working.
 */
export default async function TableTokenRedirect({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  redirect(`/t/${token}`);
}
