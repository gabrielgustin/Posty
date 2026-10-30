import { esJuridico } from "@/lib/rubros";
import type { Formato, Pieza, Punto } from "@/lib/tipos";

// Una pieza vertical (historia o reel) es una secuencia de escenas.
export type Escena =
  | { tipo: "portada" }
  | { tipo: "lista" }
  | { tipo: "punto"; indice: number; punto: Punto }
  | { tipo: "cierre" }
  | { tipo: "encuesta" }
  | { tipo: "placa"; indice: number };

type ConContenido = Pick<Pieza, "formato" | "contenido">;

export const tienePlacas = (pieza: Pick<Pieza, "contenido">) => Boolean(pieza.contenido.placas?.length);

export function escenasDe(pieza: ConContenido): Escena[] {
  if (pieza.contenido.placas?.length) return pieza.contenido.placas.map((_, indice) => ({ tipo: "placa", indice }));
  if (pieza.contenido.sticker) return [{ tipo: "encuesta" }];
  if (pieza.formato === "historia") return [{ tipo: "portada" }, { tipo: "lista" }, { tipo: "cierre" }];
  return [
    { tipo: "portada" },
    ...pieza.contenido.puntos.map((punto, indice) => ({ tipo: "punto" as const, indice, punto })),
    { tipo: "cierre" },
  ];
}

// Milisegundos que dura cada escena en la vista previa.
export const DURACION: Record<"historia" | "reel", number> = { historia: 4500, reel: 3000 };

export function laminasDe(pieza: ConContenido) {
  return pieza.contenido.placas?.length || (pieza.contenido.sticker ? 1 : pieza.contenido.puntos.length + 2);
}

// Guion para grabar o editar la pieza vertical fuera de la app.
export function guionDe(pieza: ConContenido): string[] {
  const paso = DURACION[pieza.formato === "historia" ? "historia" : "reel"] / 1000;
  const { titulo, bajada, puntos, cierre } = pieza.contenido;
  return escenasDe(pieza).map((escena, i) => {
    const tiempo = `${(i * paso).toFixed(0)}–${((i + 1) * paso).toFixed(0)} s`;
    if (escena.tipo === "placa") return `${tiempo} · Placa ${escena.indice + 1}`;
    if (escena.tipo === "encuesta") return `${tiempo} · En pantalla: “${titulo}”. Agregá el sticker de Encuesta con: ${pieza.contenido.sticker?.opciones.join(" / ")}`;
    if (escena.tipo === "portada") return `${tiempo} · En pantalla: “${titulo}”. ${bajada}`;
    if (escena.tipo === "lista") return `${tiempo} · En pantalla: ${puntos.map((p) => p.titulo).join(" · ")}`;
    if (escena.tipo === "punto")
      return `${tiempo} · En pantalla: “${escena.punto.titulo}”.${escena.punto.texto ? ` Voz: ${escena.punto.texto}` : ""}`;
    return `${tiempo} · Cierre: ${cierre}`;
  });
}

const HORARIOS: Record<Formato, { hora: string; motivo: string }> = {
  post: { hora: "10:00", motivo: "A media mañana hay más lectura de publicaciones informativas." },
  carrusel: { hora: "18:30", motivo: "A la tarde hay más tiempo para deslizar y leer." },
  historia: { hora: "09:30", motivo: "Las historias se miran más a primera hora." },
  reel: { hora: "19:30", motivo: "A la noche se mira más video." },
};

// Horario orientativo según el formato. No usa estadísticas de la cuenta.
export function horarioSugerido(formato: Formato, fecha: string) {
  const dia = new Date(fecha + "T00:00:00Z").getUTCDay();
  if (dia === 0 || dia === 6) return { hora: "11:00", motivo: "Los fines de semana la actividad empieza más tarde." };
  return HORARIOS[formato];
}

// Pistas del vocabulario de un estudio jurídico: tema → área.
const PISTAS_JURIDICAS: [RegExp, RegExp][] = [
  [/despid|trabaj|sueldo|laboral|indemniz|emplead/, /labor|trabajo/],
  [/sucesi|herenc|testament|hereder/, /sucesi/],
  [/divorc|aliment|famil|hij|convivenc|pareja|matrimon/, /famil/],
  [/compra|garant|consum|producto|arrepent|reclam|ahorro/, /consum/],
  [/alquil|contrato|boleto|escritura|inmueble|carta documento/, /contrat|inmueble/],
  [/transito|dano|choque|lesion/, /dano/],
];

// Pistas del vocabulario de los demás rubros: tema → área.
const PISTAS_GENERALES: [RegExp, RegExp][] = [
  [/curso|taller|capacita/, /curso|taller|capacit/],
  [/grano|moler|molienda|tostad|para llevar/, /grano|tostad/],
  [/factur/, /factur/],
  [/monotribut|recategor|cuota/, /monotribut/],
  [/\b(arca|afip|clave fiscal|alta|baja)\b/, /arca|afip|alta/],
  [/ingresos brutos|iibb|rentas/, /ingresos brutos|iibb/],
  [/ganancias|bienes personales/, /ganancias|bienes/],
  [/talle|medid/, /talle/],
  [/\b(lav|guard|cuid|encog|dure|manten)/, /cuidad|cuidado/],
  [/solar|hidrat|piel|fototipo/, /hidrat|facial|piel/],
  [/running|correr|trote|maraton/, /running|correr/],
  [/principiante|empezar|empezas|arrancar|primera vez/, /principiante|inicial|evaluacion/],
  [/descans|movilidad|elonga|calent|estir/, /movilidad|descans|elonga/],
  [/desayun|merienda|cafe|medialuna|tostada/, /desayun|merienda|cafe/],
  [/almuerz|menu|plato|viand/, /almuerz|menu|plato/],
  [/cena|noche/, /cena/],
  [/delivery|envio|pedido|entrega|take ?away/, /delivery|envio|take|pedido/],
  [/evento|cumple|fiesta|celebr/, /evento/],
  [/promo|descuento|oferta|2x1|cuotas/, /promo|ofert/],
  [/novedad|nuevo|lanzamiento|coleccion|temporada|llego/, /nuevo|colecc|novedad/],
  [/depil|laser/, /depil|laser/],
  [/facial|piel|limpieza|rostro/, /facial|piel/],
  [/unas|manicur|esmalt/, /una|manicur/],
  [/masaje|relaj|descontract/, /masaj/],
  [/clase|entren|rutina|ejercicio|fuerza|musculo/, /clase|entren|funcional|fuerza|rutina/],
  [/impuesto|monotribut|ganancias|afip|arca|factura/, /impuest|monotribut|factur/],
  [/sueldo|recibo|liquidacion/, /sueld|liquid/],
  [/balance|sociedad|contabilidad/, /balance|sociedad|contab/],
  [/turno|consulta|control|revision/, /consult|turno|control/],
  [/presupuesto|cotiza|precio/, /presupuest|cotiz|precio/],
];

const plano = (texto: string) => texto.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

const raices = (texto: string) =>
  new Set(
    plano(texto)
      .split(/[^a-z0-9ñ]+/)
      .filter((p) => p.length >= 4)
      .map((p) => p.slice(0, 5)),
  );

function porPistas(t: string, areas: string[], pistas: [RegExp, RegExp][]) {
  for (const [pista, area] of pistas) {
    if (!pista.test(t)) continue;
    const hallada = areas.find((a) => area.test(plano(a)));
    if (hallada) return hallada;
  }
  return null;
}

// Área del perfil que mejor corresponde al tema, si alguna coincide: primero por el vocabulario del rubro
// (jurídico si el rubro es jurídico o no se indica) y después por palabras en común con el nombre del área.
export function areaSugerida(tema: string, areas: string[], rubro?: string): string | null {
  const t = plano(tema);
  const juridico = !rubro || esJuridico(rubro);
  const hallada = (juridico ? porPistas(t, areas, PISTAS_JURIDICAS) : null) ?? porPistas(t, areas, PISTAS_GENERALES);
  if (hallada) return hallada;
  const delTema = raices(tema);
  let mejor: string | null = null;
  let puntaje = 0;
  for (const area of areas) {
    const comunes = [...raices(area)].filter((r) => delTema.has(r)).length;
    if (comunes > puntaje) {
      mejor = area;
      puntaje = comunes;
    }
  }
  return mejor;
}

// Cuando ninguna pista alcanza, las piezas se reparten entre las áreas del perfil en orden y sin azar.
export function areaPorTurno(areas: string[], turno: number) {
  return areas.length > 0 ? areas[((turno % areas.length) + areas.length) % areas.length] : "";
}

// ¿Queda lugar para otro fondo con IA en el mes? Cuenta las piezas del mes que ya lo tienen y las que lo están esperando.
export function quedanFondosIA(piezas: Pick<Pieza, "id" | "fecha" | "contenido">[], pedidas: Set<string>, mes: string, max: number) {
  const delMes = piezas.filter((p) => p.fecha.startsWith(mes));
  const ocupadas = new Set(delMes.filter((p) => p.contenido.diseno?.fondo.tipo === "ia" || pedidas.has(p.id)).map((p) => p.id));
  return ocupadas.size < max;
}
