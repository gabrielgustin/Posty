import Link from "next/link";
import { BotonInicio, clasesBoton } from "./base";
import { NOMBRE } from "./contenido";

export const SECCIONES = [
  { ancla: "#como-funciona", nombre: "Cómo funciona" },
  { ancla: "#ejemplos", nombre: "Ejemplos" },
  { ancla: "#planes", nombre: "Planes" },
  { ancla: "#preguntas", nombre: "Preguntas" },
];

export function Barra() {
  return (
    <header className="sticky top-0 z-40 border-b border-linea bg-fondo/90 backdrop-blur">
      <a
        href="#garantias"
        className="block bg-[var(--sol)] px-4 py-3 text-center text-[13px] font-semibold text-tinta md:text-sm"
      >
        Tu primer mes es <strong className="font-extrabold">gratis</strong> · Cancelás cuando quieras
      </a>
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4 min-[400px]:px-5 md:gap-8 md:px-8">
        <a href="#inicio" className="-my-2 shrink-0 py-2" aria-label={`${NOMBRE}, ir al inicio`}>
          {/* Logo horizontal: ancho mínimo 96 px, según la guía de marca. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/marca/logo/posty-logo-horizontal.svg" alt={NOMBRE} className="hidden h-8 w-auto min-[340px]:block" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/marca/logo/posty-isotipo.svg" alt={NOMBRE} className="h-8 w-auto min-[340px]:hidden" />
        </a>
        <nav className="hidden items-center gap-7 text-sm text-suave md:flex">
          {SECCIONES.map((s) => (
            <a key={s.ancla} href={s.ancla} className="toque transition hover:text-tinta">
              {s.nombre}
            </a>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <Link href="/ingresar" className={clasesBoton("secundario", "chico")}>
            Iniciar sesión
          </Link>
          <BotonInicio variante="oscuro" tamanio="chico">
            Probar gratis
          </BotonInicio>
        </div>
      </div>
    </header>
  );
}
