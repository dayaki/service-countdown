import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, EB_Garamond, Inter } from "next/font/google";
import localFont from "next/font/local";
import "./globals.css";

// Body/UI text.
const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "700", "900"],
  display: "swap",
  variable: "--font-body",
});

// Trivia questions, options and verses.
const serif = EB_Garamond({
  subsets: ["latin"],
  weight: ["400", "500"],
  display: "swap",
  variable: "--font-serif",
});

// Trivia timer digits. EB Garamond only ships old-style figures, whose 4 and
// 9 drop below the line; Cormorant Garamond's figures are lining.
const serifDigits = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["500"],
  display: "swap",
  variable: "--font-serif-digits",
});

// "Service starts:" label.
const label = localFont({
  src: "./fonts/Telma-Medium.otf",
  weight: "500",
  style: "normal",
  display: "swap",
  variable: "--font-label",
});

// The countdown digits.
const display = localFont({
  src: "./fonts/ClashDisplay-Bold.otf",
  weight: "700",
  style: "normal",
  display: "swap",
  variable: "--font-display",
});

export const metadata: Metadata = {
  title: "Carol Service Countdown",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${serif.variable} ${serifDigits.variable} ${label.variable} ${display.variable}`}
    >
      <body>{children}</body>
    </html>
  );
}
