import { nivelesDe, tipoDeRubro, type Nivel } from "@/lib/rubros";
import { normalizar } from "@/lib/texto";
import type { Contenido } from "@/lib/tipos";
import { patronesDe } from "./reglas";

export type { Nivel };
export type Categoria = "promesa" | "testimonio" | "comparacion" | "sensacionalismo" | "salud" | "antesydespues";

// "bloquea": la pieza no se puede aprobar hasta corregirla. "avisa": se muestra el aviso y la persona decide.
export interface Alerta {
  categoria: Categoria;
  frase: string;
  nivel: Nivel;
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
  salud: {
    nombre: "Cura o afirmación de salud",
    motivo: "No se puede prometer que algo cura o elimina una dolencia si no está comprobado.",
  },
  antesydespues: {
    nombre: "Antes y después",
    motivo: "Las comparaciones de antes y después se leen como promesa de resultado y están mal vistas en este rubro.",
  },
};

// Qué reglas se revisan en un rubro y con qué nivel. Sin rubro (o con uno desconocido) rige el chequeo
// genérico: solo avisa del lenguaje de presión.
export function categoriasDe(rubro?: string): Categoria[] {
  return Object.keys(nivelesDe(rubro)) as Categoria[];
}

export function nivelDe(categoria: Categoria, rubro?: string): Nivel | undefined {
  return nivelesDe(rubro)[categoria];
}

// Frases como «sin dietas milagrosas» o «no garantizamos resultados» niegan la promesa, no la hacen.
// En los rubros profesionales (jurídico y contable) el chequeo sigue siendo estricto, como siempre.
const NEGACION = /\b(sin|no|nunca|ni|mitos? (de|sobre)|falsos?|enganos?|cuidado con|desconfia de|desconfie de)\s+$/;
const negada = (plano: string, indice: number) => NEGACION.test(plano.slice(Math.max(0, indice - 25), indice));

export function revisarTexto(texto: string, rubro?: string): Alerta[] {
  const plano = normalizar(texto);
  const alertas: Alerta[] = [];
  const niveles = nivelesDe(rubro);
  const estricto = tipoDeRubro(rubro).id === "profesional";
  for (const categoria of Object.keys(niveles) as Categoria[]) {
    const nivel = niveles[categoria]!;
    for (const regla of patronesDe(categoria, rubro)) {
      const hallazgo = regla.exec(plano);
      if (!hallazgo) continue;
      if (!estricto && categoria !== "sensacionalismo" && negada(plano, hallazgo.index)) continue;
      // Quitar tildes no cambia el largo, así que la posición vale para el original.
      const frase = texto.slice(hallazgo.index, hallazgo.index + hallazgo[0].length).trim();
      if (!alertas.some((a) => a.categoria === categoria && a.frase.toLowerCase() === frase.toLowerCase())) {
        alertas.push({ categoria, frase, nivel });
      }
    }
  }
  return alertas;
}

// Lo que impide aprobar y lo que solo avisa.
export const bloqueos = (alertas: Alerta[]) => alertas.filter((a) => a.nivel === "bloquea");
export const avisos = (alertas: Alerta[]) => alertas.filter((a) => a.nivel === "avisa");
export const hayBloqueo = (alertas: Alerta[]) => alertas.some((a) => a.nivel === "bloquea");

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
