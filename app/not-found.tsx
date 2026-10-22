import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { metadatosDe, plataformaDelHost } from "@/lib/plataforma";

// En el dominio de un revendedor (marca blanca) la pestaña lleva su nombre, no el de Posty.
export async function generateMetadata(): Promise<Metadata> {
  const p = plataformaDelHost((await headers()).get("host"));
  return p.id === "posty" ? {} : { ...metadatosDe(p), title: `Página no encontrada · ${p.nombre}` };
}

// No dibuja nada: avisa que el título depende del dominio y se arma al pedir la página.
async function SegunDominio() {
  await connection();
  return null;
}

// Página para direcciones que no existen, en castellano y sin marca (sirve también para los revendedores).
export default function NoEncontrada() {
  return (
    <main className="grid min-h-dvh place-items-center px-4 py-16 text-center">
      <div className="max-w-md">
        <p className="font-titulo text-sm font-bold text-suave">Error 404</p>
        <h1 className="mt-2 font-titulo text-3xl font-bold text-tinta">No encontramos esta página</h1>
        <p className="mt-3 text-suave">Puede que la dirección esté mal escrita o que la página ya no exista.</p>
        <Link
          href="/"
          className="mt-8 inline-flex min-h-12 items-center justify-center rounded-xl bg-coral px-6 font-titulo text-sm font-bold text-sobre-coral hover:brightness-95"
        >
          Volver al inicio
        </Link>
      </div>
      <Suspense>
        <SegunDominio />
      </Suspense>
    </main>
  );
}
