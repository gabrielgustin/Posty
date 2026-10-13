import { Falta, Seccion } from "./base";
import { CONDICIONES_CM, NOMBRE } from "./contenido";

const PUNTOS = [
  {
    titulo: "Una cuenta por marca",
    texto: "Cada emprendimiento tiene su logo, sus colores, su voz y su plan.",
  },
  {
    titulo: "Todo en un solo lugar",
    texto: "Pasás de una marca a otra desde el mismo panel, con su calendario y sus piezas por aprobar.",
  },
  {
    titulo: "Vos ponés el criterio",
    texto: `${NOMBRE} arma las piezas. Vos revisás, ajustás y cuidás la relación con cada cliente.`,
  },
];

export function ParaCms() {
  return (
    <Seccion
      id="community-managers"
      banda
      titulo="¿Llevás las redes de varios emprendimientos?"
      bajada={`${NOMBRE} también es para vos. Menos tiempo armando piezas, más tiempo para cada cliente.`}
    >
      <ul className="grid gap-x-8 gap-y-8 md:grid-cols-3">
        {PUNTOS.map((punto) => (
          <li key={punto.titulo} className="border-t border-linea pt-6">
            <h3 className="text-lg tracking-tight">{punto.titulo}</h3>
            <p className="mt-2 text-[15px] leading-relaxed text-suave">{punto.texto}</p>
          </li>
        ))}
      </ul>
      <p className="mt-10 text-[15px] text-suave">
        {CONDICIONES_CM || <Falta>precio y condiciones para community managers y agencias</Falta>}
      </p>
    </Seccion>
  );
}
