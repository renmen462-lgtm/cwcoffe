import type { Metadata } from "next";
import { Playfair_Display, Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { ToastProvider } from "@/components/ToastProvider";

const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const jetbrains = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

const SITE_DESCRIPTION =
  "Pesan kopi favorit 24 jam, scan QR meja, dan menu Tunjangan Produktif resmi CW Coffee & Eatery.";

export const metadata: Metadata = {
  metadataBase: new URL("https://cwcoffe.vercel.app"),
  title: "CW Coffee & Eatery — #SemangatTiadaBatas • Open 24 Hours",
  description: SITE_DESCRIPTION,
  icons: {
    icon: [
      { url: "/icon.png", type: "image/png", sizes: "512x512" },
      { url: "/favicon.ico", sizes: "48x48" },
    ],
    apple: [{ url: "/apple-icon.png", sizes: "180x180", type: "image/png" }],
    shortcut: ["/favicon.ico"],
  },
  openGraph: {
    type: "website",
    locale: "id_ID",
    url: "https://cwcoffe.vercel.app",
    siteName: "CW Coffee & Eatery",
    title: "CW Coffee & Eatery — #SemangatTiadaBatas • Open 24 Hours",
    description: SITE_DESCRIPTION,
    images: [
      {
        url: "https://cwcoffe.vercel.app/images/brand/og-cw-coffee.jpg",
        secureUrl: "https://cwcoffe.vercel.app/images/brand/og-cw-coffee.jpg",
        width: 800,
        height: 800,
        alt: "Logo Resmi CW Coffee & Eatery",
        type: "image/jpeg",
      },
    ],
  },
  twitter: {
    card: "summary",
    title: "CW Coffee & Eatery — #SemangatTiadaBatas • Open 24 Hours",
    description: SITE_DESCRIPTION,
    images: ["https://cwcoffe.vercel.app/images/brand/og-cw-coffee.jpg"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      className={`${playfair.variable} ${jakarta.variable} ${jetbrains.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#F4F7FA] text-[#0B2154]">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
