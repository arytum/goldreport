import type { Metadata, Viewport } from "next";
import { Geist, Newsreader } from "next/font/google";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const display = Newsreader({ variable: "--font-display", subsets: ["latin"], weight: ["400", "500", "600"] });

export const metadata: Metadata = {
  metadataBase: new URL("https://gold.tummala.net"),
  title: "Gold Report: 30 years of gold and what moves it",
  description:
    "A live gold price tracker and a plain-English report on the 20 factors that have driven gold over the last 30 years, with charts and a statistical outlook.",
  openGraph: {
    title: "Gold Report: 30 years of gold and what moves it",
    description: "Live gold price, 20 factors charted against gold, and a statistical outlook.",
    url: "https://gold.tummala.net",
    siteName: "Gold Report",
    type: "article",
  },
  appleWebApp: { title: "Gold Report", capable: true, statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f8f6f1" },
    { media: "(prefers-color-scheme: dark)", color: "#100f0d" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${display.variable} antialiased`}>
      <body className="min-h-dvh font-sans">{children}</body>
    </html>
  );
}
