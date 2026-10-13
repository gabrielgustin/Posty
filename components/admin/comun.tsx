import type { Rentabilidad } from "@/lib/admin/metricas";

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

export function EtiquetaCobro({ cobro, proximo }: { cobro: "al-dia" | "vencido" | "sin-cobros"; proximo: string | null }) {
  if (cobro === "sin-cobros") return <span className="text-suave">—</span>;
  const vencido = cobro === "vencido";
  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${
        vencido
          ? "bg-red-100 text-red-900 dark:bg-red-400/15 dark:text-red-200"
          : "bg-emerald-100 text-emerald-900 dark:bg-emerald-400/15 dark:text-emerald-200"
      }`}
    >
      {vencido ? "Vencido" : `Al día${proximo ? ` · vence ${fechaLarga(proximo)}` : ""}`}
    </span>
  );
}
