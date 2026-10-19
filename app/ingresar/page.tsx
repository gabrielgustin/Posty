import type { Metadata } from "next";
import Link from "next/link";
import "@/components/landing/landing.css";
import { SITIO } from "@/lib/sitio";
import { Formulario } from "./formulario";

export const metadata: Metadata = {
  metadataBase: new URL(SITIO),
  title: "Iniciar sesión · Posty",
  robots: { index: false },
};

// Ingreso de demostración al panel (ver actions.ts).
export default function Ingresar() {
  return (
    <main className="landing grid min-h-dvh place-items-center px-5 py-10">
      <div className="w-full max-w-sm">
        <Link href="/" aria-label="Posty, volver al inicio" className="toque inline-flex">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/marca/logo/posty-logo-horizontal.svg" alt="Posty" className="h-9 w-auto" />
        </Link>

        <div className="mt-8 rounded-3xl border border-linea bg-panel p-7 md:p-9">
          <h1 className="text-2xl tracking-tight">Iniciar sesión</h1>
          <p className="mt-2 text-[15px] leading-relaxed text-suave">
            Entrá a tu panel para revisar, aprobar y descargar tu contenido.
          </p>
          <Formulario />
        </div>

        <p className="mt-6 text-center text-sm text-suave">
          <Link href="/" className="toque underline underline-offset-4 transition hover:text-tinta">
            Volver al inicio
          </Link>
        </p>
      </div>
    </main>
  );
}
