import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { Suspense } from "react";
import "@/components/landing/landing.css";
import { metadatosDe, plataformaDelHost, PLATAFORMAS } from "@/lib/plataforma";
import { SITIO } from "@/lib/sitio";
import { Formulario } from "./formulario";

const plataformaActual = async () => plataformaDelHost((await headers()).get("host"));

export async function generateMetadata(): Promise<Metadata> {
  const p = await plataformaActual();
  if (p.id === "posty") return { metadataBase: new URL(SITIO), title: "Iniciar sesión · Posty", robots: { index: false } };
  return { ...metadatosDe(p), title: `Iniciar sesión · ${p.nombre}` };
}

// Ingreso al panel. En el dominio de un revendedor (marca blanca) no aparece nada de Posty ni la recuperación por mail.
async function Contenido() {
  const p = await plataformaActual();
  const posty = p.id === "posty";
  return (
    <main className="landing grid min-h-dvh place-items-center px-5 py-10">
      <div className="w-full max-w-sm">
        {posty ? (
          <Link href="/" aria-label="Posty, volver al inicio" className="toque inline-flex">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={PLATAFORMAS.posty.logo} alt="Posty" className="h-9 w-auto" />
          </Link>
        ) : p.logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={p.logo} alt={p.nombre} className="h-9 w-auto" />
        ) : (
          <p className="font-titulo text-2xl font-bold tracking-tight text-tinta">{p.nombre}</p>
        )}

        <div className="mt-8 rounded-3xl border border-linea bg-panel p-7 md:p-9">
          <h1 className="text-2xl tracking-tight">Iniciar sesión</h1>
          <p className="mt-2 text-[15px] leading-relaxed text-suave">
            Entrá a tu panel para revisar, aprobar y descargar tu contenido.
          </p>
          <Formulario recuperar={posty} />
        </div>

        {posty && (
          <p className="mt-6 text-center text-sm text-suave">
            <Link href="/" className="toque underline underline-offset-4 transition hover:text-tinta">
              Volver al inicio
            </Link>
          </p>
        )}
      </div>
    </main>
  );
}

export default function Ingresar() {
  return (
    <Suspense fallback={<main className="landing min-h-dvh" />}>
      <Contenido />
    </Suspense>
  );
}
