import type { Metadata, Viewport } from "next";
import { ProveedorDatos } from "@/components/proveedor-datos";
// Tipografías servidas desde el propio proyecto: la demo no depende de internet.
import "@fontsource-variable/geist";
import "@fontsource-variable/montserrat";
import "@fontsource-variable/lora";
import "./globals.css";

export const metadata: Metadata = {
  title: "Foja · Contenido para estudios jurídicos",
  description: "Calendario mensual de publicaciones para redes, listo para que el estudio revise y apruebe.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

const TEMA_GUARDADO = `try{var t=localStorage.getItem("foja:tema");if(t)document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es-AR"
      suppressHydrationWarning
      className="h-full antialiased"
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: TEMA_GUARDADO }} />
      </head>
      <body className="min-h-full font-sans">
        <ProveedorDatos>{children}</ProveedorDatos>
      </body>
    </html>
  );
}
