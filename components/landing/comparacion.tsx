import { Resalte, Seccion } from "./base";
import { NOMBRE } from "./contenido";
import { Revelar } from "./efectos";

// Posty frente a un community manager: los mismos pasos del mes y, sobre todo, lo que cuesta cada uno.
type Quien = "posty" | "cm" | "vos";

const PASOS = ["Pensar qué publicar", "Diseñar las piezas", "Escribir los textos", "Revisar y aprobar"];

const OPCIONES: { id: Quien; nombre: string; quien: Quien[]; costo: string; detalle: string; destacada?: boolean }[] = [
  {
    id: "posty",
    nombre: NOMBRE,
    quien: ["posty", "posty", "posty", "vos"],
    costo: "Suscripción mensual",
    detalle: "Sabés lo que pagás cada mes.",
    destacada: true,
  },
  {
    id: "cm",
    nombre: "Community manager",
    quien: ["cm", "cm", "cm", "vos"],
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
      fondo="blanco"
      escalonado
      etiqueta="¿Quién hace qué?"
      titulo={
        <>
          El mismo trabajo de un community manager, <Resalte>con una cuota mucho más accesible.</Resalte>
        </>
      }
    >
      <div className="mx-auto grid max-w-4xl grid-cols-[minmax(0,1fr)] gap-5 md:grid-cols-2">
        {OPCIONES.map((opcion, n) => {
          return (
            <Revelar
              como="article"
              retraso={n * 110}
              key={opcion.id}
              className={`flex flex-col rounded-3xl border-2 bg-fondo p-6 md:p-7 ${
                opcion.destacada ? "border-tinta shadow-[0_20px_40px_rgba(31,58,52,0.10)]" : "border-transparent"
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-lg tracking-tight">{opcion.nombre}</h3>
                {opcion.destacada && (
                  <span className="rounded-full bg-[var(--coral)] px-3 py-1 text-[13px] font-bold text-tinta">Más accesible</span>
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
                      <span className={`shrink-0 rounded-full px-3 py-1 text-[13px] font-semibold ${etiqueta.chip}`}>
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
