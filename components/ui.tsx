import type { Estado, Formato } from "@/lib/tipos";
import { ESTADOS, FORMATOS } from "@/lib/tipos";

const TRAZOS: Record<string, React.ReactNode> = {
  calendario: (
    <>
      <rect x="3.5" y="5" width="17" height="15" rx="2.5" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
    </>
  ),
  perfil: (
    <>
      <path d="M4 20V7l8-4 8 4v13" />
      <path d="M9 20v-5h6v5M9 10h.01M15 10h.01" />
    </>
  ),
  generar: <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16z" />,
  aprobar: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M8.5 12.2l2.4 2.4 4.6-5" />
    </>
  ),
  entrega: <path d="M12 4v11m0 0l-4-4m4 4l4-4M5 19h14" />,
  salir: <path d="M10 4H6a2 2 0 00-2 2v12a2 2 0 002 2h4M15 8l4 4-4 4M9 12h10" />,
  historial: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  sol: (
    <>
      <circle cx="12" cy="12" r="3.5" />
      <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4" />
    </>
  ),
  luna: <path d="M20 14.5A8 8 0 019.5 4a7 7 0 1010.5 10.5z" />,
  izquierda: <path d="M14.5 6l-6 6 6 6" />,
  derecha: <path d="M9.5 6l6 6-6 6" />,
  abajo: <path d="M6 9.5l6 6 6-6" />,
  cerrar: <path d="M6 6l12 12M18 6L6 18" />,
  alerta: (
    <>
      <path d="M12 4l9 15.5H3L12 4z" />
      <path d="M12 10v4.5M12 17h.01" />
    </>
  ),
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  candado: (
    <>
      <rect x="5" y="10.5" width="14" height="9.5" rx="2.5" />
      <path d="M8.5 10.5V8a3.5 3.5 0 017 0v2.5" />
    </>
  ),
  foto: (
    <>
      <rect x="3.5" y="5.5" width="17" height="13" rx="2.5" />
      <circle cx="12" cy="12" r="3.2" />
      <path d="M8.5 5.5l1.2-2h4.6l1.2 2" />
    </>
  ),
  mas: <path d="M12 5v14M5 12h14" />,
  copiar: (
    <>
      <rect x="8" y="8" width="12" height="12" rx="2" />
      <path d="M16 8V6a2 2 0 00-2-2H6a2 2 0 00-2 2v8a2 2 0 002 2h2" />
    </>
  ),
  reloj: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </>
  ),
  subir: <path d="M12 16V5m0 0L8 9m4-4l4 4M5 19h14" />,
  post: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="3" />
      <path d="M4 15l4.5-4.5L13 15l2.5-2.5L20 17" />
    </>
  ),
  carrusel: (
    <>
      <rect x="7" y="4.5" width="10" height="15" rx="2" />
      <path d="M3.5 7.5v9M20.5 7.5v9" />
    </>
  ),
  historia: (
    <>
      <circle cx="12" cy="12" r="8.5" strokeDasharray="3.2 2.6" />
      <circle cx="12" cy="12" r="3.5" />
    </>
  ),
  reel: (
    <>
      <rect x="4" y="4" width="16" height="16" rx="3.5" />
      <path d="M10.2 9.2v5.6l4.8-2.8-4.8-2.8z" />
    </>
  ),
  corazon: <path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0112 7.4 4.3 4.3 0 0119.5 10c0 5.4-7.5 10-7.5 10z" />,
  comentario: <path d="M20 11.5a8 8 0 01-11.8 7L4 20l1.5-4A8 8 0 1120 11.5z" />,
  enviar: <path d="M20.5 3.5L10 14m10.5-10.5L14 20.5l-4-6.5-6.5-4 17-6.5z" />,
  guardar: <path d="M6.5 4h11v16.5l-5.5-4-5.5 4V4z" />,
  pausa: <path d="M9 6v12M15 6v12" />,
  play: <path d="M8 5.5v13l10.5-6.5L8 5.5z" />,
  escudo: (
    <>
      <path d="M12 3.5l7 2.5v5.5c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6l7-2.5z" />
      <path d="M9 12l2.2 2.2L15.2 10" />
    </>
  ),
  rehacer: <path d="M19 8.5A8 8 0 104.6 15M19 4v4.5h-4.5" />,
  editar: <path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" />,
  ojo: (
    <>
      <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
      <circle cx="12" cy="12" r="2.8" />
    </>
  ),
  flecha: <path d="M5 12h14m0 0l-5-5m5 5l-5 5" />,
  plan: <path d="M4 7h16M4 12h16M4 17h10" />,
  ajustes: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M6 6l1.6 1.6M16.4 16.4L18 18M6 18l1.6-1.6M16.4 7.6L18 6" />
    </>
  ),
  resumen: <path d="M4 20V10m6 10V4m6 16v-7m4 7H2" />,

};

export function Icono({ nombre, className = "size-5" }: { nombre: string; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      {TRAZOS[nombre]}
    </svg>
  );
}

export const COLOR_ESTADO: Record<Estado, { punto: string; etiqueta: string }> = {
  pendiente: {
    punto: "bg-amber-500",
    etiqueta: "bg-amber-100 text-amber-900 dark:bg-amber-400/15 dark:text-amber-200",
  },
  aprobada: {
    punto: "bg-emerald-500",
    etiqueta: "bg-emerald-100 text-emerald-900 dark:bg-emerald-400/15 dark:text-emerald-200",
  },
  cambios: {
    punto: "bg-sky-500",
    etiqueta: "bg-sky-100 text-sky-900 dark:bg-sky-400/15 dark:text-sky-200",
  },
  publicada: {
    punto: "bg-violet-500",
    etiqueta: "bg-violet-100 text-violet-900 dark:bg-violet-400/15 dark:text-violet-200",
  },
  descartada: {
    punto: "bg-stone-400",
    etiqueta: "bg-stone-200 text-stone-700 dark:bg-stone-400/15 dark:text-stone-300",
  },
};

export function EtiquetaEstado({ estado }: { estado: Estado }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${COLOR_ESTADO[estado].etiqueta}`}
    >
      <span className={`size-1.5 rounded-full ${COLOR_ESTADO[estado].punto}`} />
      {ESTADOS[estado]}
    </span>
  );
}

export function EtiquetaFormato({ formato }: { formato: Formato }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-suave">
      <Icono nombre={formato} className="size-4" />
      {FORMATOS[formato]}
    </span>
  );
}

export function Encabezado({
  titulo,
  descripcion,
  children,
}: {
  titulo: string;
  descripcion: string;
  children?: React.ReactNode;
}) {
  return (
    <header className="mb-5 flex flex-wrap items-end justify-between gap-3 md:mb-8 md:gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight md:text-[28px]">{titulo}</h1>
        <p className="mt-1.5 max-w-xl text-[15px] text-suave">{descripcion}</p>
      </div>
      {children}
    </header>
  );
}

export function Tarjeta({ className = "", children }: { className?: string; children: React.ReactNode }) {
  return <section className={`rounded-2xl border border-linea bg-panel ${className}`}>{children}</section>;
}

const BOTON = {
  primario: "bg-coral text-sobre-coral hover:brightness-95",
  secundario: "border border-linea bg-panel hover:bg-realce",
  sutil: "text-suave hover:bg-realce hover:text-tinta",
};

export function Boton({
  variante = "secundario",
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variante?: keyof typeof BOTON }) {
  return (
    <button
      type="button"
      {...props}
      className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-xl px-4 py-1.5 text-balance font-titulo leading-tight text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-40 ${BOTON[variante]} ${className}`}
    />
  );
}

export const CAMPO =
  "w-full rounded-xl border border-linea bg-panel px-3.5 py-2.5 text-[15px] outline-none transition placeholder:text-suave/70 focus:border-coral-profundo/60 focus:ring-4 focus:ring-coral/15";
