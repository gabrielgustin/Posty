import Link from "next/link";
import { Icono } from "@/components/ui";
import { SECCIONES } from "./barra";
import { BotonInicio } from "./base";
import { DEMO, enlaceWhatsApp, NOMBRE, WHATSAPP } from "./contenido";
import { Revelar } from "./efectos";

export function Cierre() {
  return (
    <section id="cierre" className="mx-auto max-w-6xl px-5 py-20 md:px-8 md:py-28">
      <Revelar className="rounded-3xl bg-tinta px-6 py-16 text-center text-fondo md:px-12 md:py-20">
        <h2 className="mx-auto max-w-2xl text-balance text-3xl tracking-tight md:text-5xl md:leading-[1.08]">
          Empezá el mes con el contenido resuelto.
        </h2>
        <p className="mx-auto mt-5 max-w-xl text-[17px] leading-relaxed opacity-75">
          Tu primer mes es gratis. Elegí tu plan, cargá tu marca y recibí el calendario listo para aprobar.
        </p>
        <BotonInicio className="mt-9">
          Probar 1 mes gratis
          <Icono nombre="flecha" className="size-4" />
        </BotonInicio>
      </Revelar>
    </section>
  );
}

export function Pie() {
  return (
    <footer className="border-t border-linea">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-10 text-sm text-suave md:flex-row md:items-center md:justify-between md:px-8">
        <div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/marca/logo/posty-logo-horizontal.svg" alt={NOMBRE} className="h-8 w-auto" />
          <p className="mt-3">Tu contenido de Instagram, sin vueltas.</p>
        </div>
        <nav className="flex flex-wrap gap-x-6 gap-y-2">
          {SECCIONES.map((s) => (
            <a key={s.ancla} href={s.ancla} className="transition hover:text-tinta">
              {s.nombre}
            </a>
          ))}
          {DEMO && (
            <Link href={DEMO} className="transition hover:text-tinta">
              Ver la demo
            </Link>
          )}
          {WHATSAPP && (
            <a href={enlaceWhatsApp()} target="_blank" rel="noopener noreferrer" className="transition hover:text-tinta">
              Consultas
            </a>
          )}
          <Link href="/terminos" className="transition hover:text-tinta">
            Términos
          </Link>
          <Link href="/privacidad" className="transition hover:text-tinta">
            Privacidad
          </Link>
        </nav>
      </div>

      <div className="border-t border-linea">
        <div className="mx-auto flex max-w-6xl items-center justify-center gap-3 px-5 py-5 text-sm text-suave md:px-8">
          <span>Powered by</span>
          <a
            href="https://www.autogestiva.com.ar"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Autogestiva (se abre en una pestaña nueva)"
            className="transition hover:opacity-80"
          >
            {/* Logo recoloreado a Tinta y recortado, para que acompañe la paleta de Posty. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/aliados/autogestiva-tinta.png" alt="Autogestiva" className="h-10 w-auto" />
          </a>
        </div>
      </div>
    </footer>
  );
}
