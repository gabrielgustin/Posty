import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PaginaResumen } from "@/components/resumen/pagina";
import { metadatosDe, plataformaDelHost } from "@/lib/plataforma";
import { cargarResumenPublico } from "@/lib/resumen-publico";

// Página pública del plan de contenido de una cuenta, para quien recibe el enlace secreto. Sin sesión y sin buscadores.
export async function generateMetadata(): Promise<Metadata> {
  const p = plataformaDelHost((await headers()).get("host"));
  return {
    ...metadatosDe(p),
    title: `Plan de contenido · ${p.nombre}`,
    robots: { index: false, follow: false, nocache: true },
    referrer: "no-referrer",
  };
}

async function Contenido({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const datos = await cargarResumenPublico(token);
  if (!datos) notFound();
  const { estudio, piezas } = datos;
  return (
    <>
      <header className="border-b border-linea bg-panel">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-4">
          <span
            className="grid size-10 shrink-0 place-items-center rounded-xl font-titulo text-lg font-bold"
            style={{ background: estudio.colores.primario, color: "#fff" }}
            aria-hidden
          >
            {estudio.nombre.trim().charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0">
            <h1 className="truncate font-titulo text-lg font-bold leading-tight">{estudio.nombre}</h1>
            <p className="truncate text-sm text-suave">{estudio.bajada || "Plan de contenido para redes"}</p>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-5">
        <PaginaResumen estudio={estudio} piezas={piezas} publico />
      </main>
    </>
  );
}

export default function PaginaCompartida({ params }: { params: Promise<{ token: string }> }) {
  return (
    <div className="min-h-dvh bg-fondo">
      <Suspense fallback={<div className="min-h-dvh" aria-busy="true" />}>
        <Contenido params={params} />
      </Suspense>
    </div>
  );
}
