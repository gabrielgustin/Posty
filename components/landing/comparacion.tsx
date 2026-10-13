import { Seccion } from "./base";
import { NOMBRE } from "./contenido";
import { Revelar } from "./efectos";

// Posty frente a un community manager: los mismos pasos del mes y, sobre todo, lo que cuesta cada uno.
type Quien = "posty" | "cm" | "vos";

const PASOS = ["Pensar qué publicar", "Diseñar las piezas", "Escribir los textos", "Revisar y aprobar", "Publicar"];

const OPCIONES: { id: Quien; nombre: string; quien: Quien[]; costo: string; detalle: string; destacada?: boolean }[] = [
  {
    id: "posty",
    nombre: NOMBRE,
    quien: ["posty", "posty", "posty", "vos", "vos"],
    costo: "Una cuota mensual fija",
    detalle: "Sabés lo que pagás cada mes, sin honorarios a convenir.",
    destacada: true,
  },
  {
    id: "cm",
    nombre: "Un community manager",
    quien: ["cm", "cm", "cm", "vos", "cm"],
    costo: "Honorario a convenir",
    detalle: "Un profesional dedicado: el costo más alto del mes.",
  },
];

const ETIQUETA: Record<Quien, { texto: string; chip: string; barra: string }> = {
  posty: { texto: NOMBRE, chip: "bg-[var(--coral)]/20 text-tinta", barra: "bg-[var(--coral)]" },
  cm: { texto: "El CM", chip: "bg-[var(--sol)]/50 text-tinta", barra: "bg-[var(--sol)]" },
  vos: { texto: "Vos", chip: "bg-tinta text-fondo", barra: "bg-tinta" },
};

export function Comparacion() {
  return (
    <Seccion
      id="comparacion"
      banda
      escalonado
      titulo="¿Quién hace qué cada mes?"
      bajada={`${NOMBRE} hace el mismo trabajo que un community manager, con una cuota mucho más accesible.`}
    >
      <div className="mx-auto grid max-w-4xl gap-5 md:grid-cols-2">
        {OPCIONES.map((opcion, n) => {
          return (
            <Revelar
              como="article"
              retraso={n * 110}
              key={opcion.id}
              className={`flex flex-col rounded-3xl border bg-fondo p-6 md:p-7 ${
                opcion.destacada ? "border-tinta shadow-xl shadow-black/5" : "border-linea"
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-lg tracking-tight">{opcion.nombre}</h3>
                {opcion.destacada && (
                  <span className="rounded-full bg-[var(--coral)] px-3 py-1 text-xs font-bold text-tinta">Más accesible</span>
                )}
              </div>

              <p className="titulo mt-5 text-3xl leading-tight tracking-tight md:text-4xl">{opcion.costo}</p>
              <p className="mt-2 text-[15px] text-suave">{opcion.detalle}</p>

              <div className="mt-4 flex gap-1.5" aria-hidden>
                {opcion.quien.map((q, i) => (
                  <span
                    key={i}
                    className={`segmento h-2 flex-1 rounded-full ${ETIQUETA[q].barra}`}
                    style={{ "--i": i } as React.CSSProperties}
                  />
                ))}
              </div>

              <ol className="mt-6 flex flex-col">
                {PASOS.map((paso, i) => {
                  const etiqueta = ETIQUETA[opcion.quien[i]];
                  return (
                    <li key={paso} className="flex items-center justify-between gap-3 border-t border-linea py-3 text-[15px]">
                      <span>{paso}</span>
                      <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${etiqueta.chip}`}>
                        {etiqueta.texto}
                      </span>
                    </li>
                  );
                })}
              </ol>

            </Revelar>
          );
        })}
      </div>
    </Seccion>
  );
}
