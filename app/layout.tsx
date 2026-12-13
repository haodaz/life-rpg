import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Life RPG",
  description: "Life is an RPG. But you are the hero. Text your to-dos, fight them as monsters, level up for real.",
  metadataBase: new URL("https://life-rpg-gilt-ten.vercel.app"),
  openGraph: {
    title: "Life RPG · you are the hero",
    description: "Text your to-dos on iMessage. Fight them as monsters. Level up for real.",
    siteName: "Life RPG",
    type: "website",
  },
  twitter: { card: "summary_large_image", title: "Life RPG · you are the hero", description: "Text your to-dos on iMessage. Fight them as monsters. Level up for real." },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#f4ecd8" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const msScript = process.env.NEXT_PUBLIC_MS_SCRIPT_SRC;
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700&family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
        {msScript ? <script src={msScript} defer /> : null}
      </head>
      <body>{children}</body>
    </html>
  );
}
