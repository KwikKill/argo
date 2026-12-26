import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Instrument_Sans } from "next/font/google";
import "./globals.css";

const display = Bricolage_Grotesque({ variable: "--font-display", subsets: ["latin", "latin-ext"], weight: ["700", "800"] });
const sans = Instrument_Sans({ variable: "--font-sans", subsets: ["latin", "latin-ext"], weight: ["400", "600"] });

const title = "Argo, tes jeux Steam compatibles Archipelago";
const description = "Entre ton profil Steam et vois lesquels de tes jeux se jouent en multiworld Archipelago.";

export const metadata: Metadata = { title, description, openGraph: { title, description, type: "website", locale: "fr_FR" } };

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#0b5a5e" },
    { media: "(prefers-color-scheme: dark)", color: "#0a3d42" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${display.variable} ${sans.variable}`}>
      <body>{children}</body>
    </html>
  );
}
