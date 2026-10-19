import Link from "next/link";
import { SECCIONES } from "./barra";
import { DEMO, enlaceWhatsApp, NOMBRE, WHATSAPP } from "./contenido";

export function Pie() {
  return (
    <footer className="border-t border-linea">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-5 py-10 text-sm text-suave md:flex-row md:items-center md:justify-between md:px-8">
        <div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/marca/logo/posty-logo-horizontal.svg" alt={NOMBRE} className="h-8 w-auto" />
          <p className="mt-3">Tu contenido de Instagram, sin vueltas.</p>
        </div>
        <nav className="flex flex-wrap gap-x-6 gap-y-0">
          {SECCIONES.map((s) => (
            <a key={s.ancla} href={s.ancla} className="toque transition hover:text-tinta">
              {s.nombre}
            </a>
          ))}
          {DEMO && (
            <Link href={DEMO} className="toque transition hover:text-tinta">
              Ver la demo
            </Link>
          )}
          {WHATSAPP && (
            <a href={enlaceWhatsApp()} target="_blank" rel="noopener noreferrer" className="toque transition hover:text-tinta">
              Consultas
            </a>
          )}
          <Link href="/terminos" className="toque transition hover:text-tinta">
            Términos
          </Link>
          <Link href="/privacidad" className="toque transition hover:text-tinta">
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
