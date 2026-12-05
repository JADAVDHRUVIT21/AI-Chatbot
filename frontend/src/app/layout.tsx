import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "Lumina AI - Your Intelligent Assistant",
    template: "%s | Lumina AI",
  },
  description:
    "Experience intelligent conversations with Lumina AI. Ask questions, explore ideas, write code, and get things done with your AI companion.",
  applicationName: "Lumina AI",
  keywords: [
    "Lumina AI",
    "AI Chatbot",
    "Artificial Intelligence",
    "AI Assistant",
    "Smart Chat",
  ],
  authors: [{ name: "Lumina AI" }],
  creator: "Lumina AI",
  robots: {
    index: true,
    follow: true,
  },
  icons: {
    icon: "/favicon.png",
    shortcut: "/favicon.png",
    apple: "/favicon.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#09090d",
  colorScheme: "dark light",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="flex min-h-full flex-col antialiased">
        {children}
      </body>
    </html>
  );
}