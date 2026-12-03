import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Inter } from "next/font/google";
import { SerwistProvider } from "@serwist/turbopack/react";
import "./globals.css";
import { Sidebar } from "@/components/layout/Sidebar";
import { Logo } from "@/components/layout/Logo";
import { BarraInferior } from "@/components/layout/BarraInferior";
import { InicializadorDatos } from "@/components/layout/InicializadorDatos";
import { ControladorSesion } from "@/components/layout/ControladorSesion";
import { NavegacionSinConexion } from "@/components/pwa/NavegacionSinConexion";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "LEX Chile · Panel jurídico", template: "%s · LEX Chile" },
  description: "Panel de trabajo para abogados en Chile: causas, plazos, análisis de casos y redacción.",
  applicationName: "LEX Chile",
  appleWebApp: { capable: true, title: "LEX Chile", statusBarStyle: "default" },
  icons: { apple: "/icons/apple-touch-icon.png" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#17263e",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-CL" className={`${inter.variable} antialiased`}>
      <body className="min-h-dvh bg-fondo font-sans text-texto">
        <SerwistProvider swUrl="/serwist/sw.js" disable={process.env.NODE_ENV === "development"}>
          <InicializadorDatos />
          <ControladorSesion />
          <NavegacionSinConexion />
          <div className="min-h-dvh">
            <Sidebar />
            {/* El panel lateral es fixed: el contenido se desplaza su ancho (248px) desde lg. */}
            <div className="min-w-0 lg:pl-[248px] print:pl-0">
              <div className="no-imprimir flex items-center border-b border-borde bg-marino px-4 py-3 lg:hidden">
                <Link href="/" className="no-underline">
                  <Logo tamano="chico" />
                </Link>
                <span className="ml-2 text-xs text-[#aebed1]">Panel jurídico</span>
              </div>
              <main className="mx-auto w-full max-w-[1150px] px-4 pt-6 pb-[calc(5rem+env(safe-area-inset-bottom))] sm:px-6 lg:px-8 lg:pt-8 lg:pb-10">
                {children}
              </main>
            </div>
          </div>
          <BarraInferior />
        </SerwistProvider>
      </body>
    </html>
  );
}
