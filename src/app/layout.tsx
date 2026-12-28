import type { Metadata, Viewport } from "next";
import { Inter, Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { ToastProvider } from "@/components/ui/toast";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-mono-code",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "CreatorFlow — Sistema Operacional para Criadores de Conteúdo",
    template: "%s · CreatorFlow",
  },
  description:
    "Centralize ideias, planejamento editorial, produção, demandas, parcerias, financeiro e inteligência artificial respeitando a sua personalidade.",
};

export const viewport: Viewport = {
  themeColor: "#172238",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="pt-BR"
      className={`${inter.variable} ${jakarta.variable} ${jetbrainsMono.variable} h-full`}
    >
      <body className="min-h-full bg-[#F4F5F7] text-[#172238] antialiased">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
