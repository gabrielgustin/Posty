import type { Estudio } from "@/lib/tipos";

// Recorrido guiado de bienvenida: se muestra una vez a quien recién se da de alta (cuenta en prueba) y se puede volver a
// abrir desde Ayuda. `ruta` es la sección del menú que se resalta en ese paso; sin ruta, el paso va al centro.
export interface PasoRecorrido {
  id: string;
  ruta?: string;
  titulo: string;
  texto: string;
  // Texto del botón que lleva a la sección ya mismo (cierra el recorrido).
  ir?: string;
}

export const PASOS: PasoRecorrido[] = [
  {
    id: "bienvenida",
    titulo: "¡Bienvenido a Posty!",
    texto:
      "En menos de 2 minutos te mostramos cómo se arma tu mes de contenido, paso a paso. Posty te arma las publicaciones; vos las revisás y las subís cuando quieras.",
  },
  {
    id: "perfil",
    ruta: "perfil",
    titulo: "1. Contanos de tu marca",
    texto:
      "Acá cargás cómo es tu negocio: tus colores, tu forma de hablar, a quién le hablás. Cuanto más completo, más suena a vos todo lo que Posty escribe.",
    ir: "Ir al perfil",
  },
  {
    id: "calendario",
    ruta: "calendario",
    titulo: "2. Armá tu mes",
    texto:
      "En el Calendario tocás «Armar mi mes» y Posty planifica las publicaciones e historias de todo el mes según tu plan. Podés mover cualquier pieza de día arrastrándola.",
    ir: "Ir al calendario",
  },
  {
    id: "aprobacion",
    ruta: "aprobacion",
    titulo: "3. Revisá y aprobá",
    texto:
      "Cada pieza pasa por tu visto bueno: la aprobás, pedís cambios o la descartás. Nada se publica sin que vos lo digas.",
    ir: "Ir a Aprobación",
  },
  {
    id: "generador",
    ruta: "generador",
    titulo: "¿Algo no te convence?",
    texto:
      "El Corrector AI te deja pedirle cambios conversando: «más corto», «sin emojis», «otro título». Ajusta la pieza y vuelve a Aprobación.",
    ir: "Ir al Corrector AI",
  },
  {
    id: "entrega",
    ruta: "entrega",
    titulo: "4. Descargá y publicá",
    texto:
      "Las piezas aprobadas se descargan acá: imágenes listas, texto con hashtags y el horario sugerido. Las subís vos a Instagram: Posty nunca te pide tu contraseña.",
    ir: "Ir a Entrega",
  },
  {
    id: "resumen",
    ruta: "resumen",
    titulo: "Tu plan de un vistazo",
    texto:
      "El Resumen junta todo el plan en una página y te deja crear un enlace para mostrárselo a otra persona, sin que tenga cuenta.",
    ir: "Ir al Resumen",
  },
  {
    id: "final",
    titulo: "Listo, ya sabés cómo funciona",
    texto:
      "Empezá armando tu mes. Si más adelante querés volver a ver este recorrido, lo encontrás en «Ayuda», en el menú.",
    ir: "Armar mi mes",
  },
];

// ¿Corresponde mostrar solo el recorrido? Cuenta en prueba, que todavía no lo vio y con la prueba vigente.
export function debeMostrarse(estudio: Pick<Estudio, "estado" | "recorridoVisto" | "pruebaHasta">, hoy: string): boolean {
  if (estudio.estado !== "prueba" || estudio.recorridoVisto) return false;
  return !estudio.pruebaHasta || estudio.pruebaHasta >= hoy;
}
