// Lo que la marca cuenta antes de armar el mes: novedades, qué quiere destacar y fechas especiales.
// Se le pasa a la IA junto con el perfil para que las piezas sean más personales. Se guarda en este
// navegador, por cuenta y por mes, solo para que no tenga que volver a escribirlo.

export interface ContextoMes {
  // Qué quiere lograr este mes (una de las opciones de FOCOS o texto libre corto).
  foco: string;
  // Qué pasó o qué novedades vale la pena contar.
  novedades: string;
  // Qué le gustaría sumar o destacar (una idea por línea). Se convierten en temas del mes.
  sumar: string;
  // Fechas, promociones u horarios especiales.
  fechas: string;
}

export const CONTEXTO_VACIO: ContextoMes = { foco: "", novedades: "", sumar: "", fechas: "" };

export const MAX_CONTEXTO = 600;
export const MAX_FOCO = 80;

export const FOCOS = [
  "Conseguir consultas nuevas",
  "Mostrar cómo trabajamos",
  "Presentar una novedad",
  "Educar a mi público",
  "Fidelizar a mis clientes",
];

export const hayContexto = (c: ContextoMes) => Boolean(c.foco || c.novedades.trim() || c.sumar.trim() || c.fechas.trim());

// Recorta y limpia lo que llega (del navegador o del servidor): solo campos conocidos y con tope de largo.
export function limpiarContexto(valor: unknown): ContextoMes | undefined {
  if (!valor || typeof valor !== "object") return undefined;
  const v = valor as Record<string, unknown>;
  const texto = (x: unknown, max: number) => (typeof x === "string" ? x.trim().slice(0, max) : "");
  const limpio: ContextoMes = {
    foco: texto(v.foco, MAX_FOCO),
    novedades: texto(v.novedades, MAX_CONTEXTO),
    sumar: texto(v.sumar, MAX_CONTEXTO),
    fechas: texto(v.fechas, MAX_CONTEXTO),
  };
  return hayContexto(limpio) ? limpio : undefined;
}

// Cada línea (o cada elemento separado por punto y coma) de "qué querés sumar" es un tema del mes.
export function temasDelContexto(c: ContextoMes | undefined): string[] {
  if (!c) return [];
  const vistos = new Set<string>();
  const temas: string[] = [];
  for (const crudo of c.sumar.split(/\n|;/)) {
    const tema = crudo.replace(/^[-•*\d.)\s]+/, "").trim().slice(0, 120);
    const clave = tema.toLowerCase();
    if (tema.length < 3 || vistos.has(clave)) continue;
    vistos.add(clave);
    temas.push(tema);
    if (temas.length >= 8) break;
  }
  return temas;
}

// Texto para el pedido a la IA.
export function describirContexto(c: ContextoMes) {
  return [
    c.foco && `Lo que quiere lograr este mes: ${c.foco}`,
    c.novedades && `Qué pasó o qué novedades quiere contar: ${c.novedades}`,
    c.sumar && `Qué quiere sumar o destacar:\n${c.sumar}`,
    c.fechas && `Fechas, promociones u horarios especiales: ${c.fechas}`,
  ]
    .filter(Boolean)
    .join("\n");
}

const clave = (estudioId: string, mes: string) => `posty:v1:contexto:${estudioId}:${mes}`;

export function leerContexto(estudioId: string, mes: string): ContextoMes {
  try {
    const crudo = localStorage.getItem(clave(estudioId, mes));
    if (crudo) return limpiarContexto(JSON.parse(crudo)) ?? CONTEXTO_VACIO;
  } catch {
    // Almacenamiento bloqueado: se parte de cero.
  }
  return CONTEXTO_VACIO;
}

export function guardarContexto(estudioId: string, mes: string, c: ContextoMes) {
  try {
    localStorage.setItem(clave(estudioId, mes), JSON.stringify(c));
  } catch {
    // No es crítico: solo evita tener que reescribirlo.
  }
}
