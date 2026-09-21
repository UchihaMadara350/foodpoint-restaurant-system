import type { Metadata } from "next";
import { Manrope, Newsreader } from "next/font/google";
import "./globals.css";

const sans = Manrope({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const display = Newsreader({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
  weight: ["500", "600", "700"],
});

const restaurantName =
  process.env.NEXT_PUBLIC_RESTAURANT_NAME ?? "FoodPoint";

export const metadata: Metadata = {
  title: {
    default: restaurantName,
    template: `%s · ${restaurantName}`,
  },
  description: "Order at your table, takeaway, or book a table.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${sans.variable} ${display.variable}`}>
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
