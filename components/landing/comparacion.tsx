import { Seccion } from "./base";
import { NOMBRE } from "./contenido";
import { Revelar } from "./efectos";

// Quién hace cada paso del mes en cada opción. Las tres columnas comparten los mismos pasos,
// así que se lee de un vistazo cuánto queda de tu lado.
type Quien = "posty" | "cm" | "vos";

const PASOS = ["Pensar qué publicar", "Diseñar las piezas", "Escribir los textos", "Revisar y aprobar", "Publicar"];

const OPCIONES: { id: Quien; nombre: string; quien: Quien[]; costo: string; destacada?: boolean }[] = [
  {
    id: "posty",
    nombre: NOMBRE,
    quien: ["posty", "posty", "posty", "vos", "vos"],
    costo: "Cuota mensual fija, según el plan",
    destacada: true,
  },
  {
    id: "cm",
    nombre: "Un community manager",
    quien: ["cm", "cm", "cm", "vos", "cm"],
    costo: "Honorario mensual a convenir",
  },
  {
    id: "vos",
    nombre: "Hacerlo vos",
    quien: ["vos", "vos", "vos", "vos", "vos"],
    costo: "Tus horas",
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
      bajada="El trabajo es el mismo en las tres opciones. Mirá cuánto queda de tu lado."
    >
      <div className="grid gap-5 lg:grid-cols-3">
        {OPCIONES.map((opcion, n) => {
          const tuParte = opcion.quien.filter((q) => q === "vos").length;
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
                  <span className="rounded-full bg-[var(--coral)] px-3 py-1 text-xs font-bold text-tinta">La más liviana</span>
                )}
              </div>

              <p className="mt-5 flex items-baseline gap-2">
                <span className="titulo text-5xl tracking-tight">
                  {tuParte}
                  <span className="text-suave"> de {PASOS.length}</span>
                </span>
              </p>
              <p className="mt-1 text-sm text-suave">pasos que hacés vos</p>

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

              <p className="mt-auto border-t border-linea pt-4 text-sm text-suave">
                <span className="font-semibold text-tinta">Costo: </span>
                {opcion.costo}
              </p>
            </Revelar>
          );
        })}
      </div>
    </Seccion>
  );
}
