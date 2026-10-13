import { BotonInicio } from "./base";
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
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-8 px-5 md:px-8">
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
        <BotonInicio variante="oscuro" tamanio="chico" className="ml-auto">
          Empezar
        </BotonInicio>
      </div>
    </header>
  );
}
