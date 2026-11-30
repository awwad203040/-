import type { Metadata, Viewport } from "next";
import "./globals.css";
import PwaRegister from "@/components/PwaRegister";
import AutoUpdateChecker from "@/components/common/AutoUpdateChecker";
import GlobalMediaController from "@/components/common/GlobalMediaController";
import AutoOfflineSync from "@/components/common/AutoOfflineSync";

export const metadata: Metadata = {
  title: "نور القرآن — رفيقك مع القرآن",
  description: "المصحف الشريف — نور القرآن | Quran Mushaf — Noor Al-Quran",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "نور القرآن",
  },
};

export const viewport: Viewport = {
  themeColor: "#123B2A",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  minimumScale: 1,
  userScalable: false,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ar" dir="rtl" className="h-full">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover" />
        <link rel="icon" type="image/png" sizes="64x64" href="/favicon.png" />
        <link rel="icon" href="/favicon.ico" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var l=localStorage.getItem('noor_app_language')||'ar';document.documentElement.lang=l;document.documentElement.dir=(l==='ar'||l==='ur')?'rtl':'ltr';}catch(e){}})();`,
          }}
        />
      </head>
      <body
        className="min-h-full flex flex-col antialiased"
        style={{
          fontFamily: "'Tajawal', 'Segoe UI', Tahoma, sans-serif",
          backgroundColor: '#FBF8EF',
          color: '#17231D',
        }}
      >
        <PwaRegister />
        <AutoUpdateChecker />
        <GlobalMediaController />
        <AutoOfflineSync />
        {children}
      </body>
    </html>
  );
}
