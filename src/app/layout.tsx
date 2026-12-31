import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans_Thai } from "next/font/google";
import { PwaRegister } from "@/components/PwaRegister";
import "./globals.css";

const thaiFont = IBM_Plex_Sans_Thai({
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-thai",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Somnamkam Shop POS",
  description: "โปรแกรม POS หน้าร้านสำหรับมือถือ รับเงิน PromptPay QR พร้อมแจ้งเตือนเสียงภาษาไทย",
  manifest: "/manifest.json",
  applicationName: "Somnamkam POS",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Somnamkam",
  },
  icons: {
    icon: [
      { url: "/favicon.png", sizes: "64x64", type: "image/png" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#059669",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th" className={thaiFont.variable}>
      <body className="font-sans antialiased bg-slate-100 text-slate-900 selection:bg-emerald-100">
        <PwaRegister />
        {children}
      </body>
    </html>
  );
}
