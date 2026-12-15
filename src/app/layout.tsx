import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "HIRAIYA | Project Management & Delivery Tracking",
    template: "%s | HIRAIYA Operations",
  },
  description:
    "Centralized internal project management, task accountability, milestone tracking, and delivery monitoring platform for HIRAIYA.",
  icons: {
    icon: "/brand/hiraiya-emblem.svg",
    shortcut: "/brand/hiraiya-emblem.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="min-h-screen bg-brand-cream text-text-primary antialiased selection:bg-brand-orange/20 selection:text-brand-slate">
        {children}
      </body>
    </html>
  );
}
