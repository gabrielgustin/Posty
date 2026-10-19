import { Icono } from "@/components/ui";
import { avisos, bloqueos, CATEGORIAS, type Alerta, type Categoria } from "@/lib/cumplimiento";

function agrupar(alertas: Alerta[]) {
  const porCategoria = new Map<Categoria, string[]>();
  for (const a of alertas) porCategoria.set(a.categoria, [...(porCategoria.get(a.categoria) ?? []), a.frase]);
  return [...porCategoria];
}

// Resultado del chequeo automático de una pieza.
export function Cumplimiento({ alertas }: { alertas: Alerta[] }) {
  const graves = bloqueos(alertas);
  const leves = avisos(alertas);
  if (graves.length === 0 && leves.length === 0) {
    return (
      <div className="flex items-start gap-3 rounded-2xl border border-emerald-600/25 bg-emerald-50 px-4 py-3.5 text-emerald-900 dark:bg-emerald-400/10 dark:text-emerald-200">
        <Icono nombre="escudo" className="mt-0.5 size-5 shrink-0" />
        <div className="text-sm">
          <p className="font-semibold">Pasó el chequeo de cumplimiento</p>
          <p className="mt-0.5 opacity-80">
            No encontramos frases que tu rubro suela tener que evitar.
          </p>
        </div>
      </div>
    );
  }

  // Solo hay avisos: la pieza se puede aprobar, pero conviene mirar esas frases.
  if (graves.length === 0) {
    return (
      <div role="status" className="rounded-2xl border border-amber-600/30 bg-amber-50 px-4 py-4 text-amber-950 dark:bg-amber-400/10 dark:text-amber-100">
        <div className="flex items-start gap-3">
          <Icono nombre="alerta" className="mt-0.5 size-5 shrink-0 text-amber-600 dark:text-amber-300" />
          <div className="text-sm">
            <p className="font-semibold">Conviene revisar algunas frases</p>
            <p className="mt-0.5 opacity-80">Podés aprobar la pieza igual; es una sugerencia para cuidar el tono.</p>
          </div>
        </div>
        <ul className="mt-4 flex flex-col gap-3.5">
          {agrupar(leves).map(([categoria, frases]) => (
            <li key={categoria} className="text-sm">
              <p className="font-semibold">{CATEGORIAS[categoria].nombre}</p>
              <p className="mt-1 flex flex-wrap gap-1.5">
                {frases.map((frase) => (
                  <mark key={frase} className="rounded-md bg-amber-200/80 px-1.5 py-0.5 text-amber-950 dark:bg-amber-400/25 dark:text-amber-50">
                    “{frase}”
                  </mark>
                ))}
              </p>
              <p className="mt-1 opacity-75">{CATEGORIAS[categoria].motivo}</p>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  const porCategoria = new Map<Categoria, string[]>(agrupar(graves));

  return (
    <div
      role="alert"
      className="rounded-2xl border border-red-600/30 bg-red-50 px-4 py-4 text-red-950 dark:bg-red-400/10 dark:text-red-100"
    >
      <div className="flex items-start gap-3">
        <Icono nombre="alerta" className="mt-0.5 size-5 shrink-0 text-red-600 dark:text-red-300" />
        <div className="text-sm">
          <p className="font-semibold">Esta pieza no se puede aprobar todavía</p>
          <p className="mt-0.5 opacity-80">El chequeo automático encontró frases que tu marca no debería publicar.</p>
        </div>
      </div>
      <ul className="mt-4 flex flex-col gap-3.5">
        {[...porCategoria].map(([categoria, frases]) => (
          <li key={categoria} className="text-sm">
            <p className="font-semibold">{CATEGORIAS[categoria].nombre}</p>
            <p className="mt-1 flex flex-wrap gap-1.5">
              {frases.map((frase) => (
                <mark key={frase} className="rounded-md bg-red-200/80 px-1.5 py-0.5 text-red-950 dark:bg-red-400/25 dark:text-red-50">
                  “{frase}”
                </mark>
              ))}
            </p>
            <p className="mt-1 opacity-75">{CATEGORIAS[categoria].motivo}</p>
          </li>
        ))}
      </ul>
      {leves.length > 0 && (
        <p className="mt-4 text-sm opacity-80">
          Además, conviene revisar: {leves.map((a) => `“${a.frase}”`).join(", ")} (esto no impide aprobar).
        </p>
      )}
      <p className="mt-4 text-sm font-medium">Pedí cambios para que se rehaga sin estas frases, o descartala.</p>
    </div>
  );
}
