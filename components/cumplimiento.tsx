import { Icono } from "@/components/ui";
import { CATEGORIAS, type Alerta, type Categoria } from "@/lib/cumplimiento";

// Resultado del chequeo automático de una pieza.
export function Cumplimiento({ alertas }: { alertas: Alerta[] }) {
  if (alertas.length === 0) {
    return (
      <div className="flex items-start gap-3 rounded-2xl border border-emerald-600/25 bg-emerald-50 px-4 py-3.5 text-emerald-900 dark:bg-emerald-400/10 dark:text-emerald-200">
        <Icono nombre="escudo" className="mt-0.5 size-5 shrink-0" />
        <div className="text-sm">
          <p className="font-semibold">Pasó el chequeo de cumplimiento</p>
          <p className="mt-0.5 opacity-80">
            Sin promesas de resultado, testimonios, comparaciones ni lenguaje sensacionalista.
          </p>
        </div>
      </div>
    );
  }

  const porCategoria = new Map<Categoria, string[]>();
  for (const a of alertas) porCategoria.set(a.categoria, [...(porCategoria.get(a.categoria) ?? []), a.frase]);

  return (
    <div
      role="alert"
      className="rounded-2xl border border-red-600/30 bg-red-50 px-4 py-4 text-red-950 dark:bg-red-400/10 dark:text-red-100"
    >
      <div className="flex items-start gap-3">
        <Icono nombre="alerta" className="mt-0.5 size-5 shrink-0 text-red-600 dark:text-red-300" />
        <div className="text-sm">
          <p className="font-semibold">Esta pieza no se puede aprobar todavía</p>
          <p className="mt-0.5 opacity-80">El chequeo automático encontró frases que un estudio no puede publicar.</p>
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
      <p className="mt-4 text-sm font-medium">Pedí cambios para que se rehaga sin estas frases, o descartala.</p>
    </div>
  );
}
