import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Web30 | TRON Energy Rental",
  description: "Preview a one-hour TRON Energy rental for USDT transfers and track your sandbox orders with Web30.",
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
