import { DIAS_DE_PRUEBA, MARCAS_MINIMAS } from "@/lib/precios";
import { objetivosIniciales, pilaresIniciales, temasIniciales } from "@/lib/rubros";
import type { Estudio, Plan, Trato } from "@/lib/tipos";

// Lógica de la inscripción (/alta): qué se pide, cómo se arma la cuenta y cómo se cobra.
// Hoy todo corre en el navegador; lo único que cambia al sumar servidor es `procesarPago`
// y el guardado (otra implementación de `Repositorio`).

// "community-manager" es un plan de la landing, no un `Plan` del panel: quien lo elige
// crea su primera marca con uno de los dos planes de una marca.
export type PlanElegido = Plan | "community-manager";

export const PLANES_ELEGIBLES: PlanElegido[] = ["inicial", "avanzado", "community-manager"];

export function planDesdeURL(valor?: string): PlanElegido {
  return PLANES_ELEGIBLES.find((p) => p === valor) ?? "avanzado";
}

export interface DatosAlta {
  plan: PlanElegido;
  // Solo para "Multimarcas": cuántas marcas lleva.
  marcas: number;
  // Plan de la primera marca cuando se elige "Multimarcas".
  planMarca: Plan;
  // Solo para "Multimarcas": suma 1 reel por mes en cada marca.
  reel: boolean;
  nombre: string;
  rubro: string;
  instagram: string;
  // Opcional. Quien lo deja vacío igual avanza; si lo escribe, se valida que parezca una dirección.
  web: string;
  email: string;
  // Para volver a ingresar a la cuenta. No viaja a ningún lado: ver lib/accesos.ts.
  clave: string;
  whatsapp: string;
  trato: Trato;
  paleta: string;
}

export const DATOS_VACIOS: Omit<DatosAlta, "plan"> = {
  marcas: MARCAS_MINIMAS,
  planMarca: "avanzado",
  reel: false,
  nombre: "",
  rubro: "",
  instagram: "",
  web: "",
  email: "",
  clave: "",
  whatsapp: "",
  // No se pregunta al suscribirse: arranca de vos y se cambia desde el Perfil.
  trato: "vos",
  // Tampoco se pregunta: arranca con esta paleta y se cambia desde el Perfil.
  paleta: "bosque",
};

export interface Paleta {
  id: string;
  nombre: string;
  colores: Estudio["colores"];
  tipografia: string;
  tipografiaTexto: string;
}

// Combinaciones listas para arrancar; después se afinan desde el Perfil.
export const PALETAS: Paleta[] = [
  {
    id: "bosque",
    nombre: "Bosque",
    colores: { primario: "#1F3D36", secundario: "#4A6B5D", acento: "#B88A44", fondo: "#F4EFE6" },
    tipografia: "playfair",
    tipografiaTexto: "dmsans",
  },
  {
    id: "oceano",
    nombre: "Océano",
    colores: { primario: "#0B3C5D", secundario: "#328CC1", acento: "#F2A541", fondo: "#EEF4F8" },
    tipografia: "montserrat",
    tipografiaTexto: "inter",
  },
  {
    id: "tierra",
    nombre: "Tierra",
    colores: { primario: "#3A2618", secundario: "#8C4222", acento: "#E0912F", fondo: "#F3E9DA" },
    tipografia: "bitter",
    tipografiaTexto: "dmsans",
  },
  {
    id: "rosa",
    nombre: "Rosa",
    colores: { primario: "#4A2B3A", secundario: "#E7C6C9", acento: "#C4576A", fondo: "#F8F0EC" },
    tipografia: "playfair",
    tipografiaTexto: "raleway",
  },
  {
    id: "atardecer",
    nombre: "Atardecer",
    colores: { primario: "#2B2D42", secundario: "#8D99AE", acento: "#EF476F", fondo: "#F7F4EF" },
    tipografia: "poppins",
    tipografiaTexto: "inter",
  },
  {
    id: "pino",
    nombre: "Pino",
    colores: { primario: "#1D3B33", secundario: "#4F7566", acento: "#C98A1E", fondo: "#EEF1EA" },
    tipografia: "poppins",
    tipografiaTexto: "poppins",
  },
];

// Nombres que no pueden ser una cuenta porque ya son rutas de la app (ver docs/ARQUITECTURA.md).
const RESERVADAS = [
  "alta",
  "api",
  "ingresar",
  "precios",
  "ayuda",
  "admin",
  "app",
  "panel",
  "planes",
  "contacto",
  "terminos",
  "privacidad",
  "_next",
  "marca",
  "aliados",
];

export function slugificar(texto: string) {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

// Dirección de la cuenta: el nombre de la marca, sin repetir una existente ni chocar con una ruta fija.
export function slugLibre(nombre: string, existentes: string[]) {
  const base = slugificar(nombre) || "mi-marca";
  const ocupadas = new Set([...existentes, ...RESERVADAS]);
  if (!ocupadas.has(base)) return base;
  for (let n = 2; n < 1000; n++) {
    if (!ocupadas.has(`${base}-${n}`)) return `${base}-${n}`;
  }
  return `${base}-${Date.now().toString(36)}`;
}

// Cada marca del plan Multimarcas tiene el cupo de 2 publicaciones y 3 historias por semana.
export const planDeLaMarca = (d: Pick<DatosAlta, "plan" | "planMarca">): Plan =>
  d.plan === "community-manager" ? "avanzado" : d.plan;

export function validar(d: DatosAlta) {
  const errores: Partial<Record<"nombre" | "rubro" | "email" | "clave" | "instagram" | "web" | "whatsapp", string>> = {};
  if (d.nombre.trim().length < 2) errores.nombre = "Contanos cómo se llama tu marca.";
  if (!d.rubro) errores.rubro = "Elegí a qué se dedica.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.email.trim())) errores.email = "Escribí un email válido.";
  if (d.clave.length < 6) errores.clave = "Usá al menos 6 caracteres.";
  if (d.instagram && !/^@?[A-Za-z0-9._]{1,30}$/.test(d.instagram.trim()))
    errores.instagram = "Solo letras, números, puntos y guiones bajos.";
  if (d.web.trim() && !/^[^\s]+\.[^\s]{2,}$/.test(d.web.trim())) errores.web = "Revisá la dirección";
  if (d.whatsapp && d.whatsapp.replace(/\D/g, "").length < 8) errores.whatsapp = "Revisá el número.";
  return errores;
}

// Cuenta lista para guardar. Arranca con datos genéricos que sirven en cualquier rubro,
// para que "Completar el mes" ande desde el primer día; el Perfil los reemplaza.
// Último día del primer mes gratis (AAAA-MM-DD), contado desde hoy.
export function finDeLaPrueba(desde: Date = new Date()): string {
  const fin = new Date(desde);
  fin.setDate(fin.getDate() + DIAS_DE_PRUEBA);
  const dos = (n: number) => String(n).padStart(2, "0");
  return `${fin.getFullYear()}-${dos(fin.getMonth() + 1)}-${dos(fin.getDate())}`;
}

export function armarEstudio(d: DatosAlta, slug: string): Estudio {
  const paleta = PALETAS.find((p) => p.id === d.paleta) ?? PALETAS[0];
  const nombre = d.nombre.trim();
  const usuario = d.instagram.trim().replace(/^@/, "") || slugificar(nombre).replace(/-/g, "");
  const usted = d.trato === "usted";

  return {
    id: slug,
    slug,
    plan: planDeLaMarca(d),
    nombre,
    bajada: d.rubro,
    rubro: d.rubro,
    descripcion: "",
    usuario,
    logo: { tipo: "simbolo", simbolo: "monograma" },
    colores: paleta.colores,
    tipografia: paleta.tipografia,
    tipografiaTexto: paleta.tipografiaTexto,
    voz: {
      trato: d.trato,
      formalidad: usted ? 4 : 3,
      calidez: 3,
      tecnicismo: 2,
      extension: 2,
      emojis: "pocos",
      palabrasSi: [],
      palabrasNo: [],
      frases: [],
      llamado: "",
      ejemplos: "",
      notas: "",
    },
    areas: d.rubro ? [d.rubro] : [],
    diferenciales: [],
    publico: { descripcion: "", zona: "" },
    objetivos: objetivosIniciales(d.rubro),
    pilares: pilaresIniciales(d.rubro),
    temasPermitidos: temasIniciales(d.rubro, nombre),
    temasProhibidos: [],
    hashtagsFijos: [],
    aclaracion: "",
    // `?? ""`: un borrador guardado antes de este campo no trae `web` (ver completarAltaPendiente).
    contacto: { whatsapp: d.whatsapp.trim(), web: (d.web ?? "").trim(), email: d.email.trim(), direccion: "", horario: "" },
    ...(d.plan === "community-manager" ? { marcasContratadas: d.marcas, reelMensual: d.reel } : {}),
    pruebaHasta: finDeLaPrueba(),
  };
}

// Pasarela de pago. HOY ES UNA SIMULACIÓN: no cobra ni contacta a ningún proveedor.
// Al sumar servidor, esta función pasa a llamar a una ruta de la app que crea la suscripción
// en Mercado Pago y devuelve la dirección donde la persona completa el pago (docs/ARQUITECTURA.md).
export async function procesarPago(pedido: { plan: Plan; email: string }): Promise<{ referencia: string }> {
  void pedido; // Se usará cuando haya servidor.
  await new Promise((resolver) => setTimeout(resolver, 1600));
  return { referencia: `demo-${Date.now().toString(36)}` };
}
