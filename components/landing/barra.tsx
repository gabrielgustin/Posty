import Link from "next/link";
import { BotonInicio } from "./base";
import { NOMBRE } from "./contenido";
import { MenuMovil } from "./menu-movil";

export const SECCIONES = [
  { ancla: "#como-funciona", nombre: "Cómo funciona" },
  { ancla: "#ejemplos", nombre: "Ejemplos" },
  { ancla: "#planes", nombre: "Planes" },
  { ancla: "#preguntas", nombre: "Preguntas" },
];

// Banda sol con la promesa del mes gratis y barra fija con fondo crema translúcido. En el celular el menú se abre en
// un panel tinta (MenuMovil); «Iniciar sesión» vive ahí para que entren el logo y «Probar gratis».
export function Barra() {
  return (
    <header className="sticky top-0 z-40 border-b border-linea bg-fondo/90 backdrop-blur">
      <a
        href="#garantias"
        className="block bg-[var(--sol)] px-4 py-2.5 text-center text-sm font-medium text-tinta"
      >
        Tu primer mes es <strong className="font-bold">gratis</strong> · Cancelás cuando quieras
      </a>
      <div className="mx-auto flex min-h-[72px] max-w-6xl items-center gap-3 px-4 min-[400px]:px-5 md:gap-8 md:px-8">
        <a href="#inicio" className="-my-2 shrink-0 py-2" aria-label={`${NOMBRE}, ir al inicio`}>
          {/* Logo horizontal: ancho mínimo 96 px, según la guía de marca. En pantallas muy angostas, el isotipo. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/marca/logo/posty-logo-horizontal.svg" alt={NOMBRE} width={128} height={40} className="hidden h-9 w-auto min-[360px]:block md:h-10" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/marca/logo/posty-isotipo.svg" alt={NOMBRE} width={36} height={36} className="h-9 w-auto min-[360px]:hidden" />
        </a>
        <nav aria-label="Secciones" className="hidden items-center gap-7 text-[15px] font-medium text-tinta md:flex">
          {SECCIONES.map((s) => (
            <a key={s.ancla} href={s.ancla} className="toque transition hover:text-[var(--coral-profundo)]">
              {s.nombre}
            </a>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2 md:gap-5">
          <Link href="/ingresar" className="hidden min-h-11 items-center font-semibold text-tinta hover:text-[var(--coral-profundo)] md:inline-flex">
            Iniciar sesión
          </Link>
          <BotonInicio estilo="coral" chico>
            Probar gratis
          </BotonInicio>
          <MenuMovil secciones={SECCIONES} />
        </div>
      </div>
    </header>
  );
}
