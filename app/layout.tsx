import type { Metadata } from "next";
import { siteName, studioTitle } from "@/lib/brand";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: studioTitle, template: `%s · ${siteName}` },
  applicationName: siteName,
  openGraph: { siteName },
  description: "Soccer highlights from the whole match.",
  other: {
    "codex-preview": "development",
  },
  icons: {
    icon: "/favicon.svg?v=soccer-2",
    shortcut: "/favicon.svg?v=soccer-2",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
