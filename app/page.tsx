import type { Metadata } from "next";
import { Barra } from "@/components/landing/barra";
import { Cierre, Pie } from "@/components/landing/cierre";
import { ComoFunciona } from "@/components/landing/como-funciona";
import { Comparacion } from "@/components/landing/comparacion";
import { BarraInferior, EfectosScroll } from "@/components/landing/efectos";
import { Ejemplos } from "@/components/landing/ejemplos";
import { Garantias } from "@/components/landing/garantias";
import "@/components/landing/landing.css";
import { Planes } from "@/components/landing/planes";
import { Portada } from "@/components/landing/portada";
import { Preguntas } from "@/components/landing/preguntas";
import { SITIO } from "@/lib/sitio";

export const metadata: Metadata = {
  metadataBase: new URL(SITIO),
  alternates: { canonical: "/" },
  title: "Posty · Tu contenido de Instagram, sin vueltas",
  description:
    "Posty planifica y arma cada mes tus publicaciones, historias y reels con tu marca. Primer mes gratis y sin permanencia.",
  openGraph: {
    type: "website",
    locale: "es_AR",
    siteName: "Posty",
    url: "/",
    title: "Posty · Tu contenido de Instagram, sin vueltas",
    description: "Tus publicaciones, historias y reels del mes, armados con tu marca. Primer mes gratis y sin permanencia.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Posty · Tu contenido de Instagram, sin vueltas",
    description: "Tus publicaciones, historias y reels del mes, armados con tu marca. Primer mes gratis.",
  },
};

// Landing de venta. Sus secciones viven en components/landing.
export default function PaginaInicio() {
  return (
    <div className="landing min-h-dvh">
      <EfectosScroll />
      <Barra />
      <main>
        <Portada />
        <ComoFunciona />
        <Ejemplos />
        <Comparacion />
        <Planes />
        <Garantias />
        <Preguntas />
        <Cierre />
      </main>
      <Pie />
      <BarraInferior />
    </div>
  );
}
