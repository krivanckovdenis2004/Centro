import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CENTRO — Будь на связи",
  description: "CENTRO — пространство для общения, публикаций и сообществ.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ru" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
