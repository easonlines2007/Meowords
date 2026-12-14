import type { Metadata, Viewport } from "next";
import "@fontsource-variable/newsreader/standard.css";
import "@fontsource-variable/dm-sans";
import "./globals.css";
import "./library.css";
import "./home.css";
import "./study.css";
import "./mobile.css";
import "./polish.css";
import "./dark.css";

export const metadata: Metadata = {
  title: "Meowords · 多语言背单词",
  description: "用自己的词书学习多种语言，离线背词、发音和间隔复习。",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Meowords"
  },
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" }
    ],
    apple: [
      { url: "/cat-dark-touch.png", sizes: "180x180", media: "(prefers-color-scheme: dark)" },
      { url: "/cat-day.png", sizes: "180x180", media: "(prefers-color-scheme: light)" }
    ]
  }
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  themeColor: "#a4a1df"
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
