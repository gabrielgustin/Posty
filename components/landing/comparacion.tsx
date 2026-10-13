import { Seccion } from "./base";
import { NOMBRE } from "./contenido";

const COLUMNAS = [NOMBRE, "Community manager", "Hacerlo vos"];

const FILAS: { criterio: string; celdas: [string, string, string] }[] = [
  {
    criterio: "Constancia",
    celdas: [
      "El mes llega planificado según tu plan.",
      "Depende de su agenda y de sus otros clientes.",
      "Publicás cuando te queda tiempo.",
    ],
  },
  {
    criterio: "Tu tiempo",
    celdas: [
      "Revisás, aprobás y publicás.",
      "Reuniones, pedidos y correcciones.",
      "Pensás, diseñás y escribís cada pieza.",
    ],
  },
  {
    criterio: "Tu marca",
    celdas: [
      "La cargás una vez y todas las piezas la respetan.",
      "Hay que transmitírsela y revisar que la respete.",
      "La conocés, pero sin plantillas cada pieza sale distinta.",
    ],
  },
  {
    criterio: "Costo",
    celdas: ["Cuota mensual fija según el plan.", "Honorario mensual a convenir.", "Tus horas."],
  },
  {
    criterio: "Publicar y responder mensajes",
    celdas: [`Lo hacés vos: ${NOMBRE} te deja la pieza lista.`, "Puede hacerlo por vos.", "Lo hacés vos."],
  },
];

const GRILLA = "md:grid md:grid-cols-[0.8fr_1.2fr_1fr_1fr]";

export function Comparacion() {
  return (
    <Seccion
      id="comparacion"
      banda
      titulo={`${NOMBRE}, un community manager o hacerlo vos`}
      bajada="Depende de cuánto tiempo y presupuesto tengas. Así se comparan."
    >
      <div className="overflow-hidden rounded-2xl border border-linea bg-fondo">
        <div className={`hidden border-b border-linea text-sm font-semibold ${GRILLA}`}>
          <div />
          {COLUMNAS.map((columna, i) => (
            <div key={columna} className={`px-5 py-4 ${i === 0 ? "bg-realce" : ""}`}>
              {columna}
            </div>
          ))}
        </div>
        {FILAS.map((fila) => (
          <div key={fila.criterio} className={`border-b border-linea pb-3 last:border-0 md:pb-0 ${GRILLA}`}>
            <div className="px-5 pb-1 pt-5 text-[15px] font-semibold md:py-5">{fila.criterio}</div>
            {fila.celdas.map((celda, i) => (
              <div
                key={i}
                className={`px-5 py-2 text-[15px] leading-relaxed md:py-5 ${i === 0 ? "font-medium md:bg-realce" : "text-suave"}`}
              >
                <span className="block text-xs font-medium text-suave md:hidden">{COLUMNAS[i]}</span>
                {celda}
              </div>
            ))}
          </div>
        ))}
      </div>
    </Seccion>
  );
}
