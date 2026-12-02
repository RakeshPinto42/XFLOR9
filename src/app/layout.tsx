import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Hanken_Grotesk, Shrikhand, Silkscreen } from "next/font/google";
import "./globals.css";

// next/font self-hosts these at build time: no runtime requests to Google.
const shrikhand = Shrikhand({ weight: "400", subsets: ["latin"], variable: "--font-shrikhand" });
const hanken = Hanken_Grotesk({ subsets: ["latin"], variable: "--font-hanken" });
const silkscreen = Silkscreen({ weight: "400", subsets: ["latin"], variable: "--font-silkscreen" });
// The desktop's interface type: crisp and geometric (D2).
const geist = Geist({ subsets: ["latin"], variable: "--font-geist" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" });

export const metadata: Metadata = {
  title: { default: "XPLOR9: the 90s & 2000s entertainment hub", template: "%s | XPLOR9" },
  description: "The 90s & 2000s entertainment hub: radio, television, film songs, video, arcade games and a reading room.",
};

export const viewport: Viewport = { themeColor: "#ff6b1a" };

// Runs before first paint: pages shown inside the hub (the Reading Room) drop their own top bar.
const embeddedScript = `try{if(window.self!==window.top)document.documentElement.dataset.embedded="true"}catch(e){document.documentElement.dataset.embedded="true"}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${shrikhand.variable} ${hanken.variable} ${silkscreen.variable} ${geist.variable} ${geistMono.variable} antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: embeddedScript }} />
      </head>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
