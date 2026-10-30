import { TextareasQueCrecen } from "@/components/textareas-crecen";
import type { Metadata, Viewport } from "next";
// Tipografías servidas desde el propio proyecto: la demo no depende de internet.
import "@fontsource-variable/geist";
import "@fontsource-variable/montserrat";
import "@fontsource-variable/lora";
import "@fontsource-variable/inter";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/raleway";
import "@fontsource-variable/nunito";
import "@fontsource-variable/oswald";
import "@fontsource-variable/playfair-display";
import "@fontsource-variable/source-serif-4";
import "@fontsource-variable/bitter";
import "@fontsource/poppins/400.css";
import "@fontsource/poppins/500.css";
import "@fontsource/poppins/600.css";
import "@fontsource/poppins/700.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "Posty · Tu contenido de Instagram, sin vueltas",
  description: "Planificación y contenido mensual para redes con tu marca, listo para revisar, aprobar y publicar.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#FFF6EC" };

const TEMA_GUARDADO = `try{var t=localStorage.getItem("posty:tema");if(t)document.documentElement.dataset.theme=t}catch(e){}`;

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
        {children}
        <TextareasQueCrecen />
      </body>
    </html>
  );
}
