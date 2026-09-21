import QRCode from "qrcode";

export function tableUrl(qrToken: string): string {
  const base =
    process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  return `${base.replace(/\/$/, "")}/table/${qrToken}`;
}

/** PNG data URL of the QR code for a table token (for download/print). */
export async function qrDataUrl(qrToken: string): Promise<string> {
  return QRCode.toDataURL(tableUrl(qrToken), {
    width: 512,
    margin: 2,
    color: { dark: "#202020", light: "#ffffff" },
  });
}

/** SVG string of the QR code (for crisp printing). */
export async function qrSvg(qrToken: string): Promise<string> {
  return QRCode.toString(tableUrl(qrToken), {
    type: "svg",
    margin: 2,
    color: { dark: "#202020", light: "#ffffff" },
  });
}
