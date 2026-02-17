import type { Metadata } from "next";
import { Atkinson_Hyperlegible } from "next/font/google";
import "./globals.css";

const atkinson = Atkinson_Hyperlegible({
  weight: ["400", "700"],
  subsets: ["latin"],
  variable: "--font-atkinson",
});

export const metadata: Metadata = {
  title: "Senior Tech Support India - Screenshot Helper",
  description: "AI-powered assistant for seniors to understand screenshots and validaty news.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${atkinson.variable} font-sans antialiased bg-[#121212] text-[#E0E0E0]`}>
        {children}
      </body>
    </html>
  );
}
