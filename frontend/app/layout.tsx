import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PDF Quiz",
  description: "PDF 智能刷题 PWA",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}

