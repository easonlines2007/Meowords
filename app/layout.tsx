import type { Metadata, Viewport } from "next";
import { startupImages, themes } from "./startup";
import "@fontsource-variable/newsreader/standard.css";
import "@fontsource-variable/dm-sans";
import "./globals.css";
import "./library.css";
import "./home.css";
import "./study.css";
import "./mobile.css";
import "./polish.css";
import "./dark.css";
import "./story.css";
import "./launch.css";

export const metadata: Metadata = {
  title: "Meowords · 多语言背单词",
  description: "用自己的词书学习多种语言，离线背词、发音和间隔复习。",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    startupImage: startupImages,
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
  themeColor: themes.map(({ scheme, color }) => ({ media: `(prefers-color-scheme: ${scheme})`, color }))
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <head>
        <style>{themes.map(({ scheme, color }) =>
          `@media (prefers-color-scheme: ${scheme}){html,body{background-color:${color}}}`
        ).join("")}</style>
        <link rel="preload" href="/icon-512.png" as="image" media="(prefers-color-scheme: light)" />
        <link rel="preload" href="/cat-night.png" as="image" media="(prefers-color-scheme: dark)" />
        <link rel="preload" href="/fonts/story.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
      </head>
      <body>{children}</body>
    </html>
  );
}
