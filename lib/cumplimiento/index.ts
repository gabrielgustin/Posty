import { normalizar } from "@/lib/texto";
import type { Contenido } from "@/lib/tipos";

export type Categoria = "promesa" | "testimonio" | "comparacion" | "sensacionalismo";

export interface Alerta {
  categoria: Categoria;
  frase: string;
}

export const CATEGORIAS: Record<Categoria, { nombre: string; motivo: string }> = {
  promesa: {
    nombre: "Promesa de resultado",
    motivo: "No se puede asegurar un resultado que no depende solo de la marca.",
  },
  testimonio: {
    nombre: "Testimonio o caso de un cliente",
    motivo: "El contenido debe ser general, sin referencias a clientes ni a casos concretos.",
  },
  comparacion: {
    nombre: "Comparación con colegas o competidores",
    motivo: "No se permite compararse con colegas ni presentarse como superior a ellos.",
  },
  sensacionalismo: {
    nombre: "Lenguaje sensacionalista",
    motivo: "El tono debe ser informativo, sin urgencias ni exageraciones.",
  },
};

// Las expresiones se evalúan sobre el texto en minúsculas y sin tildes.
const REGLAS: Record<Categoria, RegExp[]> = {
  promesa: [
    /\b(te |le |les )?garantiza(mos|do|da|dos|das|n)?\b/,
    /\b(100|cien) ?(%|por ciento)/,
    /\b(siempre )?ganamos\b/,
    /\bnunca perd(emos|imos)\b/,
    /\b(te|le|les) aseguramos\b/,
    /\b(resultado|exito|cobro|triunfo)s? (asegurad|garantizad|segur)[oa]s?\b/,
    /\bcobr(as|a|aras|ara) seguro\b/,
    /\bseguro (vas a|va a) (ganar|cobrar)\b/,
    /\bindemnizacion mas alta\b/,
    /\bsin riesgo(s)?\b/,
  ],
  testimonio: [
    /\b(un|una|nuestr[oa]s?|otr[oa]) client[ea]s?\b/,
    /\btestimonio(s)?\b/,
    /\b(el|un) caso de (un|una|nuestr)/,
    /\bcaso(s)? (real(es)?|de exito)\b/,
    /\bgracias a (ellos|nosotros|el estudio|nuestro estudio)\b/,
    /\b(le|te|les) contamos el caso\b/,
  ],
  comparacion: [
    /\b(el|los|la|las) mejor(es)? (estudio|abogad|firma|equipo)/,
    /\botr[oa]s (estudios|abogados|abogadas|colegas|firmas)\b/,
    /\ba diferencia de (otros|otras|los demas|la competencia)\b/,
    /\bmejor(es)? que (otros|otras|los demas|la competencia|cualquier)/,
    /\b(numero|nro\.?|n[°º]) ?(1|uno)\b/,
    /\blider(es)? (en|del|de la)\b/,
    /\bla competencia\b/,
  ],
  sensacionalismo: [
    /\burgente\b/,
    /\b(no te lo pierdas|imperdible|increible|impactante|escandal\w+)\b/,
    /\bno (lo )?vas a (poder )?creer\b/,
    /\bte estan (robando|estafando|mintiendo)\b/,
    /\blo que (nadie|ningun abogado) te (cuenta|dice)\b/,
    /\bultima oportunidad\b/,
    /\bantes de que sea tarde\b/,
    /!{2,}/,
  ],
};

// Los rubros con reglas de publicidad profesional llevan el chequeo completo.
// En el resto, los testimonios y las comparaciones son práctica habitual.
const REGULADOS = [
  "Estudio jurídico",
  "Salud y bienestar",
  "Odontología",
  "Psicología y terapias",
  "Estudio contable",
];

export function categoriasDe(rubro?: string): Categoria[] {
  return !rubro || REGULADOS.includes(rubro) ? ["promesa", "testimonio", "comparacion", "sensacionalismo"] : ["sensacionalismo"];
}

export function revisarTexto(texto: string, rubro?: string): Alerta[] {
  const plano = normalizar(texto);
  const alertas: Alerta[] = [];
  for (const categoria of categoriasDe(rubro)) {
    for (const regla of REGLAS[categoria]) {
      const hallazgo = regla.exec(plano);
      if (!hallazgo) continue;
      // Quitar tildes no cambia el largo, así que la posición vale para el original.
      const frase = texto.slice(hallazgo.index, hallazgo.index + hallazgo[0].length).trim();
      if (!alertas.some((a) => a.categoria === categoria && a.frase.toLowerCase() === frase.toLowerCase())) {
        alertas.push({ categoria, frase });
      }
    }
  }
  return alertas;
}

// Chequeo que corre sobre cada pieza antes de mostrarla.
export function revisar(contenido: Contenido, rubro?: string): Alerta[] {
  const partes = [
    contenido.titulo,
    contenido.bajada,
    ...contenido.puntos.flatMap((p) => [p.titulo, p.texto ?? ""]),
    contenido.cierre,
    contenido.texto,
    contenido.hashtags.join(" "),
  ];
  const vistas = new Set<string>();
  return partes.flatMap((parte) => revisarTexto(parte, rubro)).filter((a) => {
    const clave = a.categoria + a.frase.toLowerCase();
    if (vistas.has(clave)) return false;
    vistas.add(clave);
    return true;
  });
}
