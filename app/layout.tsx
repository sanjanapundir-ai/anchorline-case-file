import type { Metadata, Viewport } from "next";
import { Public_Sans } from "next/font/google";
import "./globals.css";

const publicSans = Public_Sans({ variable: "--font-public-sans", subsets: ["latin"], weight: ["400", "500", "600", "700", "800"] });

export const metadata: Metadata = {
  title: "The Case File · Anchorline Capital",
  description: "Paper-trading pilot: every trade is a court case, filed so anyone can reopen it.",
};

export const viewport: Viewport = { themeColor: "#edf1ef" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${publicSans.variable} antialiased`}>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
