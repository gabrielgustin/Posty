import { hoyISO } from "@/lib/fechas";
import { normalizar } from "@/lib/texto";
import type { Estudio, Pauta } from "@/lib/tipos";

// Posty aprende de los cambios que la persona pide: si pide lo mismo dos veces ("más corto", "sin emojis"),
// pasa a ser una preferencia de la marca y entra en todos los textos que se redactan. Detectarlo no usa IA:
// es una tabla de palabras clave que apunta a una pauta canónica.

export const MAX_PAUTAS = 8;
export const VECES_PARA_PAUTA = 2;

// Cada patrón se prueba sobre el pedido sin tildes ni mayúsculas.
const PATRONES: { pauta: string; patron: RegExp }[] = [
  { pauta: "Textos más cortos", patron: /\b(mas (corto|breve|conciso|resumido)|acort|resum|menos (largo|texto|palabras)|reduc\w* (el )?(texto|largo))/ },
  { pauta: "Textos más desarrollados", patron: /\b(mas (largo|extens|detallad|completo|desarrollad)|alarg|ampli|explic\w* mas|mas informacion)/ },
  { pauta: "Tono más cercano y cálido", patron: /\b(mas (cercano|calido|humano|amigable|cordial|relajado|informal|personal)|menos (frio|distante|rigido))/ },
  { pauta: "Tono menos formal", patron: /\b(menos (formal|serio|solemne|acartonado)|mas (coloquial|natural|simple))/ },
  { pauta: "Tono más formal y profesional", patron: /\b(mas (formal|serio|profesional|sobrio|institucional)|menos (informal|coloquial))/ },
  { pauta: "Sin emojis", patron: /\b(sin (los )?emoji|saca\w* (los |el )?emoji|quita\w* (los |el )?emoji|no (uses|pongas|quiero) emoji|menos emoji|borra\w* (los )?emoji)/ },
  { pauta: "Usar algunos emojis", patron: /\b(mas emoji|agrega\w* emoji|pone\w* emoji|con emoji)/ },
  { pauta: "Lenguaje simple, sin tecnicismos", patron: /\b(sin (tecnicismos|jerga|terminos tecnicos)|menos tecnic|mas (simple|claro|facil|sencillo)|lenguaje (simple|sencillo|claro))/ },
  { pauta: "Sin signos de exclamación", patron: /\b(sin (los )?(signos de )?exclamacion|menos exclamacion|sin !)/ },
  { pauta: "Menos hashtags", patron: /\b(menos hashtag|sin hashtag|menos numerales)/ },
  { pauta: "Cierres con una invitación directa a escribir", patron: /\b(mas (llamado|invitacion)|llamado a la accion|invita\w* a (escribir|consultar|contactar))/ },
];

// La pauta canónica de un pedido, o null si no calza con ninguna.
export function detectarPauta(pedido: string): string | null {
  const t = normalizar(pedido).replace(/\s+/g, " ");
  return PATRONES.find((p) => p.patron.test(t))?.pauta ?? null;
}

// Suma un pedido a las pautas de la marca: cuenta cuántas veces se repitió ese tipo de cambio.
// Si no calza con ninguna pauta o no hay nada nuevo, devuelve el mismo arreglo.
export function sumarPedido(pautas: Pauta[] = [], pedido: string, hoy = hoyISO()): Pauta[] {
  const texto = detectarPauta(pedido);
  if (!texto) return pautas;
  const existe = pautas.some((p) => p.texto === texto);
  const lista = existe ? pautas.map((p) => (p.texto === texto ? { ...p, veces: p.veces + 1 } : p)) : [...pautas, { texto, veces: 1, desde: hoy }];
  if (lista.length <= MAX_PAUTAS) return lista;
  // Pasado el tope se descarta la menos repetida (a igual cantidad, la más vieja) que no sea la recién tocada.
  const descartada = [...lista]
    .filter((p) => p.texto !== texto)
    .sort((a, b) => a.veces - b.veces || a.desde.localeCompare(b.desde))[0];
  return lista.filter((p) => p !== descartada);
}

// Las que ya se repitieron lo suficiente como para tratarlas como preferencia de la marca.
// Solo valen las pautas de la tabla: el perfil viaja desde el navegador y no se confía en texto libre.
const CANONICAS = new Set(PATRONES.map((p) => p.pauta));
export const pautasActivas = (pautas: Pauta[] = []) => pautas.filter((p) => p.veces >= VECES_PARA_PAUTA && CANONICAS.has(p.texto));

export function describirPautas(pautas: Pauta[] = []) {
  const activas = pautasActivas(pautas);
  return activas.length ? `Preferencias que la marca ya pidió: ${activas.map((p) => p.texto).join("; ")}.` : "";
}

// Para el perfil: la marca quita una pauta y deja de aplicarse.
export const quitarPauta = (pautas: Pauta[] = [], texto: string) => pautas.filter((p) => p.texto !== texto);

// Devuelve la marca con el pedido anotado, o null si no hay nada que guardar.
export function aprenderDelPedido(estudio: Estudio, pedido: string): Estudio | null {
  if (!detectarPauta(pedido)) return null;
  return { ...estudio, pautas: sumarPedido(estudio.pautas, pedido) };
}
