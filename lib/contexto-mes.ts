// Lo que la marca cuenta antes de armar el mes: qué quiere lograr, cómo quiere sonar, qué tipo de
// contenido le gusta, novedades, qué destacar, fechas especiales y qué evitar. Se le pasa a la IA
// junto con el perfil para que las piezas sean más personales. Se guarda en este navegador, por
// cuenta y por mes, solo para que no tenga que volver a escribirlo.

export interface ContextoMes {
  // Qué quiere lograr este mes (varias opciones de FOCOS).
  focos: string[];
  // Cómo quiere sonar este mes (varias opciones de TONOS).
  tonos: string[];
  // Qué tipo de contenido le gustaría ver (varias opciones de TIPOS).
  tipos: string[];
  // Qué quiere que haga la gente después de ver las piezas (varias opciones de LLAMADOS).
  llamados: string[];
  // Qué pasó o qué novedades vale la pena contar.
  novedades: string;
  // Qué le gustaría sumar o destacar (una idea por línea). Se convierten en temas del mes.
  sumar: string;
  // Fechas, promociones u horarios especiales.
  fechas: string;
  // Qué no quiere que aparezca este mes.
  evitar: string;
}

export const CONTEXTO_VACIO: ContextoMes = {
  focos: [],
  tonos: [],
  tipos: [],
  llamados: [],
  novedades: "",
  sumar: "",
  fechas: "",
  evitar: "",
};

export const MAX_CONTEXTO = 600;
const MAX_OPCION = 80;
const MAX_OPCIONES = 8;

export const FOCOS = [
  "Conseguir consultas nuevas",
  "Vender un producto o servicio",
  "Ganar seguidores",
  "Mostrar cómo trabajamos",
  "Presentar una novedad",
  "Educar a mi público",
  "Fidelizar a mis clientes",
  "Mantener la cuenta activa",
];

export const TONOS = ["Cercano", "Profesional", "Didáctico", "Inspirador", "Divertido", "Emotivo"];

export const TIPOS = [
  "Consejos prácticos",
  "Preguntas frecuentes",
  "Paso a paso",
  "Mitos y verdades",
  "Errores comunes",
  "Detrás de escena",
  "Presentar al equipo",
  "Novedades del negocio",
  "Datos curiosos",
  "Ofertas y promociones",
];

export const LLAMADOS = [
  "Que nos escriban",
  "Que pidan un turno o una reserva",
  "Que compren",
  "Que nos visiten",
  "Que guarden la publicación",
  "Que la compartan",
  "Que nos sigan",
];

// Fechas que suelen dar que hablar en Argentina, para sumarlas con un toque. Son sugerencias:
// la IA solo las usa si la marca las elige.
const EFEMERIDES: Record<number, string[]> = {
  0: ["Vacaciones de verano", "Año nuevo: objetivos y organización"],
  1: ["San Valentín (14)", "Carnaval", "Vuelta a clases"],
  2: ["Día de la Mujer (8)", "Vuelta a clases", "Comienzo del otoño (21)"],
  3: ["Semana Santa", "Día de la Tierra (22)"],
  4: ["Día del Trabajador (1)", "Revolución de Mayo (25)", "Hot Sale"],
  5: ["Día del Padre (tercer domingo)", "Día de la Bandera (20)", "Comienzo del invierno (21)"],
  6: ["Vacaciones de invierno", "Día de la Independencia (9)", "Día del Amigo (20)"],
  7: ["Día de las Infancias", "Paso a la Inmortalidad de San Martín (17)"],
  8: ["Día del Maestro (11)", "Primavera y Día del Estudiante (21)"],
  9: ["Día de la Madre (tercer domingo)", "Día de la Diversidad Cultural (12)", "Halloween (31)"],
  10: ["Cyber Monday", "Día de la Tradición (10)", "Black Friday"],
  11: ["Navidad (25)", "Fin de año y balance", "Vacaciones de verano"],
};

export const efemeridesDe = (mes: number) => EFEMERIDES[mes] ?? [];

export const hayContexto = (c: ContextoMes) =>
  Boolean(
    c.focos.length ||
      c.tonos.length ||
      c.tipos.length ||
      c.llamados.length ||
      c.novedades.trim() ||
      c.sumar.trim() ||
      c.fechas.trim() ||
      c.evitar.trim(),
  );

// Cuánto contó la marca, de 0 a 1, para animarla a completar un poco más.
export function completitud(c: ContextoMes) {
  const partes = [c.focos.length, c.tonos.length, c.tipos.length, c.llamados.length, c.novedades.trim(), c.sumar.trim(), c.fechas.trim()];
  return partes.filter(Boolean).length / partes.length;
}

// Recorta y limpia lo que llega (del navegador o del servidor): solo campos conocidos y con tope de largo.
// Acepta el formato anterior, que tenía un solo "foco".
export function limpiarContexto(valor: unknown): ContextoMes | undefined {
  if (!valor || typeof valor !== "object") return undefined;
  const v = valor as Record<string, unknown>;
  const texto = (x: unknown, max: number) => (typeof x === "string" ? x.trim().slice(0, max) : "");
  const lista = (x: unknown) =>
    (Array.isArray(x) ? x : [])
      .map((o) => texto(o, MAX_OPCION))
      .filter((o, i, todas) => o && todas.indexOf(o) === i)
      .slice(0, MAX_OPCIONES);
  const limpio: ContextoMes = {
    focos: lista(Array.isArray(v.focos) ? v.focos : [v.foco]),
    tonos: lista(v.tonos),
    tipos: lista(v.tipos),
    llamados: lista(v.llamados),
    novedades: texto(v.novedades, MAX_CONTEXTO),
    sumar: texto(v.sumar, MAX_CONTEXTO),
    fechas: texto(v.fechas, MAX_CONTEXTO),
    evitar: texto(v.evitar, MAX_CONTEXTO),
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
// Los ítems de las listas se guardan uno por línea; a la IA le llegan separados con punto y coma.
const enUnaLinea = (t: string) => t.split("\n").map((l) => l.trim()).filter(Boolean).join("; ");

export function describirContexto(c: ContextoMes) {
  return [
    c.focos.length > 0 && `Lo que quiere lograr este mes: ${c.focos.join("; ")}`,
    c.tonos.length > 0 && `Cómo quiere sonar este mes (sin dejar de lado la voz de su perfil): ${c.tonos.join(", ")}`,
    c.tipos.length > 0 && `Tipos de contenido que le gustaría ver: ${c.tipos.join("; ")}`,
    c.llamados.length > 0 && `Qué quiere que haga la gente después de ver las piezas: ${c.llamados.join("; ")}`,
    c.novedades && `Qué pasó o qué novedades quiere contar: ${enUnaLinea(c.novedades)}`,
    c.sumar && `Qué quiere sumar o destacar (cada línea es una pieza):\n${c.sumar}`,
    c.fechas && `Fechas, promociones u horarios especiales: ${enUnaLinea(c.fechas)}`,
    c.evitar && `Qué NO quiere que aparezca este mes: ${enUnaLinea(c.evitar)}`,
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
