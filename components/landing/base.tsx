import Link from "next/link";
import type { Plan } from "@/lib/tipos";
import { enlaceInicio } from "./contenido";
import { Revelar } from "./efectos";

// Marca visible de un dato que falta definir (ver contenido.ts).
export function Falta({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-md border border-dashed border-amber-600/70 bg-[var(--sol)] px-2 py-0.5 text-xs font-medium text-tinta">
      Falta: {children}
    </span>
  );
}

// Tinta sobre Coral rinde 4,35: solo con texto grande y en negrita (18 px), según la guía de marca.
const BOTON = {
  primario: "bg-[var(--coral)] text-tinta hover:brightness-95",
  oscuro: "bg-tinta text-fondo font-semibold hover:opacity-90",
  secundario: "border border-linea bg-panel text-tinta font-semibold hover:bg-realce",
};

const TAMANIO = {
  normal: "min-h-12 px-6 py-2 text-lg",
  chico: "min-h-11 px-3 py-1.5 text-sm min-[400px]:px-4",
};

export function clasesBoton(variante: keyof typeof BOTON = "primario", tamanio: keyof typeof TAMANIO = "normal") {
  return `inline-flex items-center justify-center gap-2 max-w-full text-balance rounded-full text-center leading-tight transition ${BOTON[variante]} ${TAMANIO[tamanio]}`;
}

// Botón que inicia la suscripción: lleva a la inscripción de la app (/alta), con el plan elegido.
export function BotonInicio({
  plan,
  marcas,
  reel,
  variante,
  tamanio,
  className = "",
  children,
}: {
  plan?: Plan | "community-manager";
  // Solo para Agencia: cuántas marcas eligió en el contador.
  marcas?: number;
  // Solo para Agencia: lleva el reel mensual opcional.
  reel?: boolean;
  variante?: keyof typeof BOTON;
  tamanio?: keyof typeof TAMANIO;
  className?: string;
  children: React.ReactNode;
}) {
  const href = enlaceInicio(plan, marcas, reel);
  const clases = `${clasesBoton(variante, tamanio)} ${className}`;
  if (href.startsWith("http")) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" className={clases}>
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={clases}>
      {children}
    </Link>
  );
}

export function Seccion({
  id,
  titulo,
  bajada,
  banda = false,
  escalonado = false,
  children,
}: {
  id: string;
  titulo: React.ReactNode;
  bajada?: string;
  // Fondo blanco con borde, para alternar con el fondo de la página.
  banda?: boolean;
  // Cada elemento del contenido aparece por su cuenta: no se anima también el bloque entero.
  escalonado?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className={`scroll-mt-16 ${banda ? "border-y border-linea bg-panel" : ""}`}>
      <div className="mx-auto max-w-6xl px-5 py-20 md:px-8 md:py-28">
        <Revelar como="header" className="max-w-2xl">
          <h2 className="text-balance text-3xl tracking-tight md:text-[40px] md:leading-[1.1]">{titulo}</h2>
          {bajada && <p className="mt-4 text-[17px] leading-relaxed text-suave">{bajada}</p>}
        </Revelar>
        {escalonado ? (
          <div className="mt-12">{children}</div>
        ) : (
          <Revelar className="mt-12" retraso={120}>
            {children}
          </Revelar>
        )}
      </div>
    </section>
  );
}
