import type { Metadata } from "next";
import "./globals.css";
import "./network.css";

export const metadata: Metadata = {
  title: "Web30 | TRON Energy Rental",
  description: "Estimate TRON Energy rental costs for USDT transfers. Compare one-hour packages and save your quotes with Web30.",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
