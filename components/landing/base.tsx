import Link from "next/link";
import type { Plan } from "@/lib/tipos";
import { enlaceInicio } from "./contenido";

// Marca visible de un dato que falta definir (ver contenido.ts).
export function Falta({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-md border border-dashed border-amber-500/80 bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900 dark:bg-amber-400/15 dark:text-amber-200">
      Falta: {children}
    </span>
  );
}

const BOTON = {
  primario: "bg-tinta text-fondo hover:opacity-90",
  secundario: "border border-linea bg-panel hover:bg-realce",
  invertido: "bg-fondo text-tinta hover:opacity-90",
};

const TAMANIO = {
  normal: "min-h-12 px-6 text-[15px]",
  chico: "min-h-10 px-4 text-sm",
};

export function clasesBoton(variante: keyof typeof BOTON = "primario", tamanio: keyof typeof TAMANIO = "normal") {
  return `inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl font-medium transition ${BOTON[variante]} ${TAMANIO[tamanio]}`;
}

// Botón que inicia la contratación: abre WhatsApp si hay número cargado y, si no, va a /alta.
export function BotonInicio({
  plan,
  variante,
  tamanio,
  className = "",
  children,
}: {
  plan?: Plan;
  variante?: keyof typeof BOTON;
  tamanio?: keyof typeof TAMANIO;
  className?: string;
  children: React.ReactNode;
}) {
  const href = enlaceInicio(plan);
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
  children,
}: {
  id: string;
  titulo: string;
  bajada?: string;
  // Fondo blanco con borde, para alternar con el fondo de la página.
  banda?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className={`scroll-mt-16 ${banda ? "border-y border-linea bg-panel" : ""}`}>
      <div className="mx-auto max-w-6xl px-5 py-20 md:px-8 md:py-28">
        <header className="max-w-2xl">
          <h2 className="text-balance text-3xl font-semibold tracking-tight md:text-[40px] md:leading-[1.1]">{titulo}</h2>
          {bajada && <p className="mt-4 text-[17px] leading-relaxed text-suave">{bajada}</p>}
        </header>
        <div className="mt-12">{children}</div>
      </div>
    </section>
  );
}
