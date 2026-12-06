import type { Metadata } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "MixWatch — Bitcoin Mixer Intelligence",
  description:
    "CoinJoin forensic detection, flagged entity attribution, Δ AMOUNT pinning, and post-mix flow tracing for Wasabi and Samourai Whirlpool.",
  icons: {
    icon: "/icon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-screen bg-[#F7F8FA] text-[#111214] antialiased selection:bg-[#111214] selection:text-white">
        {children}
      </body>
    </html>
  );
}
