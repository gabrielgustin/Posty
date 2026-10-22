import type { Metadata } from "next";
import { Suspense } from "react";
import { Alta } from "@/components/alta/alta";
import "@/components/landing/landing.css";
import { planDesdeURL } from "@/lib/alta";
import { SITIO } from "@/lib/sitio";

export const metadata: Metadata = {
  metadataBase: new URL(SITIO),
  title: "Suscribite · Posty",
  description: "Elegí tu plan, contanos de tu marca y empezá a recibir tu contenido de redes cada mes.",
  alternates: { canonical: "/alta" },
};

type Props = { searchParams: Promise<{ [clave: string]: string | string[] | undefined }> };

// El plan llega en la dirección (/alta?plan=avanzado) desde los botones de la landing.
async function Inscripcion({ searchParams }: Props) {
  const { plan, marcas, reel, inv, paso } = await searchParams;
  return (
    <Alta
      key={`${typeof plan === "string" ? plan : ""}-${typeof marcas === "string" ? marcas : ""}-${reel === "1" ? "r" : ""}`}
      planInicial={planDesdeURL(typeof plan === "string" ? plan : undefined)}
      marcasIniciales={typeof marcas === "string" ? Number(marcas) : undefined}
      reelInicial={reel === "1"}
      invitacionInicial={typeof inv === "string" ? inv : ""}
      pasoInicial={paso === "debito" ? "debito" : undefined}
    />
  );
}

export default function PaginaAlta({ searchParams }: Props) {
  return (
    <Suspense>
      <Inscripcion searchParams={searchParams} />
    </Suspense>
  );
}
