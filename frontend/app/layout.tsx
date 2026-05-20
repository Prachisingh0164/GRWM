import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "GRWM - Get README With Me",
  description: "AI-powered GitHub profile README generator. Enter any GitHub username and watch 3 AI agents craft your perfect portfolio README.",
  keywords: ["github", "readme", "generator", "ai", "portfolio", "developer"],
  openGraph: {
    title: "GRWM - Get README With Me",
    description: "AI-powered GitHub profile README generator",
    url: "https://getreadmewithme.vercel.app",
    siteName: "GRWM",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link
          href="https://fonts.googleapis.com/css2?family=Space+Mono:ital,wght@0,400;0,700;1,400&family=Space+Grotesk:wght@300;400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
