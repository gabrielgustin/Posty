import type { Metadata } from "next";
import { Barra } from "@/components/landing/barra";
import { Cierre, Pie } from "@/components/landing/cierre";
import { ComoFunciona } from "@/components/landing/como-funciona";
import { Comparacion } from "@/components/landing/comparacion";
import { Ejemplos } from "@/components/landing/ejemplos";
import { Planes } from "@/components/landing/planes";
import { Portada } from "@/components/landing/portada";
import { Preguntas } from "@/components/landing/preguntas";

export const metadata: Metadata = {
  title: "Posty · El contenido de tu marca para redes, listo cada mes",
  description:
    "Suscripción mensual que planifica y arma tus publicaciones, historias y reels con tu marca. Vos revisás, aprobás y publicás.",
};

// Landing de venta. Sus secciones viven en components/landing.
export default function PaginaInicio() {
  return (
    <>
      <Barra />
      <main>
        <Portada />
        <ComoFunciona />
        <Ejemplos />
        <Comparacion />
        <Planes />
        <Preguntas />
        <Cierre />
      </main>
      <Pie />
    </>
  );
}
