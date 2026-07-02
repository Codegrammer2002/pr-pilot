import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PR Pilot",
  description: "AI-ready pull request risk reviewer"
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
