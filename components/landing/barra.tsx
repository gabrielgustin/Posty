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
        className="block bg-[var(--sol)] px-4 py-2 text-center text-[13px] font-semibold text-tinta md:text-sm"
      >
        Tu primer mes es <span className="relative top-[2px] mx-0.5 inline-flex h-5 items-center rounded-full bg-tinta px-2.5 align-middle leading-none text-fondo">gratis</span> · Cancelás cuando quieras
      </a>
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-5 md:gap-8 md:px-8">
        <a href="#inicio" className="shrink-0" aria-label={`${NOMBRE}, ir al inicio`}>
          {/* Logo horizontal: ancho mínimo 96 px, según la guía de marca. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/marca/logo/posty-logo-horizontal.svg" alt={NOMBRE} className="h-8 w-auto" />
        </a>
        <nav className="hidden items-center gap-7 text-sm text-suave md:flex">
          {SECCIONES.map((s) => (
            <a key={s.ancla} href={s.ancla} className="transition hover:text-tinta">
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
