import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Midas Capital",
  description: "BTC futures trading signals derived from a cat.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
