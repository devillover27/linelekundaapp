import type { Metadata } from "next";
import { Instrument_Sans, Red_Hat_Display } from "next/font/google";

import { Providers } from "@/components/providers";

import "./globals.css";

const body = Instrument_Sans({ subsets: ["latin"], variable: "--font-instrument" });
const display = Red_Hat_Display({ subsets: ["latin"], variable: "--font-redhat" });

export const metadata: Metadata = { title: "Linelekunda Admin", robots: { index: false, follow: false } };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${body.variable} ${display.variable}`}>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
