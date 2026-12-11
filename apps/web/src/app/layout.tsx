import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "DocuMind AI — Chat with your documents",
  description: "Private, source-grounded conversations with your PDFs."
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
