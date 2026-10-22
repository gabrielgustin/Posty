import type { TipoMovimiento } from "@/lib/admin/almacen";
import type { Prueba, Rentabilidad } from "@/lib/admin/metricas";
import { plataformaDeCuenta } from "@/lib/plataforma";

const ESTILO: Record<Rentabilidad, { texto: string; clases: string }> = {
  rentable: { texto: "Rentable", clases: "bg-emerald-100 text-emerald-900 dark:bg-emerald-400/15 dark:text-emerald-200" },
  ajustar: { texto: "Ajustar", clases: "bg-amber-100 text-amber-900 dark:bg-amber-400/15 dark:text-amber-200" },
  perdida: { texto: "Da pérdida", clases: "bg-red-100 text-red-900 dark:bg-red-400/15 dark:text-red-200" },
  "sin-datos": { texto: "Falta el precio", clases: "bg-realce text-suave" },
  suspendida: { texto: "De baja", clases: "bg-stone-200 text-stone-700 dark:bg-stone-400/15 dark:text-stone-300" },
};

export function EtiquetaRentabilidad({ valor }: { valor: Rentabilidad }) {
  return (
    <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${ESTILO[valor].clases}`}>
      {ESTILO[valor].texto}
    </span>
  );
}

// Marca las cuentas que todavía no fueron activadas por la administración (solo texto, sin reels ni fondos con IA).
export function EtiquetaCuenta({ estado }: { estado: string }) {
  if (estado !== "prueba") return null;
  return (
    <span className="inline-flex whitespace-nowrap rounded-full bg-violet-100 px-2.5 py-1 text-xs font-semibold text-violet-900 dark:bg-violet-400/15 dark:text-violet-200">
      En prueba
    </span>
  );
}

// De dónde viene la cuenta: Posty (venta directa) o el revendedor (marca blanca).
export function EtiquetaOrigen({ revendedor }: { revendedor?: string }) {
  const p = plataformaDeCuenta(revendedor);
  return p.id === "posty" ? (
    <span className="inline-flex whitespace-nowrap rounded-full border border-linea px-2.5 py-0.5 text-xs font-medium text-suave">Posty</span>
  ) : (
    <span className="inline-flex whitespace-nowrap rounded-full bg-tinta px-2.5 py-0.5 text-xs font-bold text-fondo">{p.nombre}</span>
  );
}

export function Estimado() {
  return (
    <span className="ml-1.5 inline-flex rounded-full bg-realce px-1.5 py-0.5 align-middle text-[10px] font-semibold uppercase tracking-wide text-suave">
      estimado
    </span>
  );
}

export function haceCuanto(dias: number | null) {
  if (dias == null) return "Sin actividad";
  if (dias === 0) return "Hoy";
  if (dias === 1) return "Ayer";
  return `Hace ${dias} días`;
}

export function Dato({ titulo, valor, nota, alerta }: { titulo: string; valor: string; nota?: string; alerta?: boolean }) {
  return (
    <div className={`rounded-2xl border bg-panel p-5 ${alerta ? "border-amber-400" : "border-linea"}`}>
      <p className="text-sm text-suave">{titulo}</p>
      <p className="mt-2 font-titulo text-2xl font-bold tracking-tight tabular-nums">{valor}</p>
      {nota && <p className="mt-1 text-xs text-suave">{nota}</p>}
    </div>
  );
}

const fechaLarga = (iso: string) =>
  new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "short" }).format(new Date(`${iso}T12:00:00`));

export function EtiquetaCobro({
  cobro,
  proximo,
  prueba,
}: {
  cobro: "al-dia" | "vencido" | "sin-cobros" | "prueba";
  proximo: string | null;
  prueba?: Prueba | null;
}) {
  if (prueba && cobro === "prueba") {
    const urgente = prueba.fase === "por-vencer";
    return (
      <span
        className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${
          urgente
            ? "bg-amber-100 text-amber-900 dark:bg-amber-400/15 dark:text-amber-200"
            : "bg-sky-100 text-sky-900 dark:bg-sky-400/15 dark:text-sky-200"
        }`}
      >
        Mes gratis · {prueba.dias === 0 ? "termina hoy" : prueba.dias === 1 ? "queda 1 día" : `quedan ${prueba.dias} días`}
      </span>
    );
  }
  if (cobro === "sin-cobros") return <span className="text-suave">—</span>;
  const vencido = cobro === "vencido";
  const gratisTerminado = vencido && prueba?.fase === "terminada";
  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${
        vencido
          ? "bg-red-100 text-red-900 dark:bg-red-400/15 dark:text-red-200"
          : "bg-emerald-100 text-emerald-900 dark:bg-emerald-400/15 dark:text-emerald-200"
      }`}
    >
      {gratisTerminado ? "Terminó el mes gratis" : vencido ? "Vencido" : `Al día${proximo ? ` · vence ${fechaLarga(proximo)}` : ""}`}
    </span>
  );
}

const TIPOS: Record<TipoMovimiento, { texto: string; clases: string }> = {
  alta: { texto: "Alta", clases: "bg-emerald-100 text-emerald-900 dark:bg-emerald-400/15 dark:text-emerald-200" },
  plan: { texto: "Plan", clases: "bg-sky-100 text-sky-900 dark:bg-sky-400/15 dark:text-sky-200" },
  baja: { texto: "Baja", clases: "bg-red-100 text-red-900 dark:bg-red-400/15 dark:text-red-200" },
  cobro: { texto: "Cobro", clases: "bg-amber-100 text-amber-900 dark:bg-amber-400/15 dark:text-amber-200" },
  mensaje: { texto: "Mensaje", clases: "bg-violet-100 text-violet-900 dark:bg-violet-400/15 dark:text-violet-200" },
  otro: { texto: "Otro", clases: "bg-realce text-suave" },
};

export function EtiquetaMovimiento({ tipo = "otro" }: { tipo?: TipoMovimiento }) {
  const t = TIPOS[tipo] ?? TIPOS.otro;
  return (
    <span className={`inline-flex shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${t.clases}`}>
      {t.texto}
    </span>
  );
}
