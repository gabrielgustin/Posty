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
      "En el Calendario tocás «Completar el mes» y Posty planifica las publicaciones e historias de todo el mes según tu plan. Podés mover cualquier pieza de día arrastrándola.",
    ir: "Ir al calendario",
  },
  {
    id: "aprobacion",
    ruta: "aprobacion",
    titulo: "3. Revisá y aprobá",
    texto:
      "Cada pieza pasa por tu visto bueno: la aprobás, la corregís conversando con el asistente («más corto», «otro título»), editás el diseño o la descartás. Nada se publica sin que vos lo digas.",
    ir: "Ir a Aprobación",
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
      "Empezá armando tu mes. En cada pantalla vas a ver una guía corta; si la cerrás, la volvés a abrir con «¿Cómo se usa esta pantalla?». Este recorrido está en «Ayuda», en el menú.",
    ir: "Armar mi mes",
  },
];

// ¿Corresponde mostrar solo el recorrido? Cuenta en prueba, que todavía no lo vio y con la prueba vigente.
export function debeMostrarse(estudio: Pick<Estudio, "estado" | "recorridoVisto" | "pruebaHasta">, hoy: string): boolean {
  if (estudio.estado !== "prueba" || estudio.recorridoVisto) return false;
  return !estudio.pruebaHasta || estudio.pruebaHasta >= hoy;
}

// Guía de cada pantalla: una tarjeta arriba de la sección que explica en pocos pasos qué se hace ahí. Se muestra sola
// hasta que la persona toca «Entendido» (queda anotado en `guiasVistas`) y se vuelve a abrir con «¿Cómo se usa esta pantalla?».
export interface GuiaPantalla {
  titulo: string;
  pasos: string[];
  // Pasos para las cuentas de revendedor (marca blanca), cuando lo de arriba no les corresponde (por ejemplo, el cobro).
  pasosRevendedor?: string[];
  consejo?: string;
}

export const GUIAS: Record<string, GuiaPantalla> = {
  perfil: {
    titulo: "Perfil: contanos de tu marca",
    pasos: [
      "Completá los datos de tu negocio: qué hacés, a quién le hablás y cómo hablás.",
      "Subí tu logo (mejor un PNG sin fondo) y elegí tus colores y tipografías.",
      "Los cambios se guardan solos: no hay botón de guardar.",
    ],
    consejo: "Cuanto más completo esté, más va a sonar a vos lo que escriba Posty.",
  },
  calendario: {
    titulo: "Calendario: armá tu mes",
    pasos: [
      "Tocá «Completar el mes»: Posty te propone los temas del mes y vos los ajustás.",
      "Elegí cómo querés tus placas y esperá a que se armen las piezas.",
      "Tocá una pieza para verla o arrastrala para cambiarla de día.",
    ],
    consejo: "Las piezas nuevas van a Aprobación: ahí decidís cuáles quedan.",
  },
  aprobacion: {
    titulo: "Aprobación: revisá antes de publicar",
    pasos: [
      "Elegí una pieza de la lista y mirala como se vería en Instagram.",
      "Si querés cambiar algo, usá «Corregir con el asistente» y pedilo con tus palabras, o «Editar diseño».",
      "Cuando te guste, tocá «Aprobar». Si no la querés, descartala.",
    ],
    consejo: "Nada se publica sin tu visto bueno.",
  },
  entrega: {
    titulo: "Entrega: descargá y publicá",
    pasos: [
      "Acá están las piezas que aprobaste, con el día y el horario sugerido.",
      "Descargá las imágenes o el video y copiá el texto con los hashtags.",
      "Subilas vos a Instagram y tocá «Ya la publiqué» para llevar la cuenta.",
    ],
    consejo: "Posty nunca te pide la contraseña de Instagram.",
  },
  resumen: {
    titulo: "Resumen: tu plan de un vistazo",
    pasos: [
      "Mirá cuántas piezas hay de cada tipo y cuántas ya publicaste.",
      "Revisá cómo va a quedar tu perfil y el plan semana por semana.",
      "Con «Compartir este plan» creás un enlace para mostrárselo a alguien sin cuenta.",
    ],
  },
  historial: {
    titulo: "Historial: todo lo que pasó",
    pasos: [
      "Acá queda anotado qué se aprobó, qué se publicó y qué se descartó, con su fecha.",
      "Sirve para consultar: no hace falta hacer nada en esta pantalla.",
    ],
  },
  ajustes: {
    titulo: "Ajustes: tu cuenta",
    pasos: [
      "Revisá tu suscripción y el próximo cobro.",
      "Cambiá tu contraseña o descargá tus datos desde «Mis datos».",
    ],
    pasosRevendedor: ["Cambiá tu contraseña o descargá tus datos desde «Mis datos»."],
  },
};

// ¿Se abre sola la guía de esta pantalla? Si existe y la persona todavía no la cerró con «Entendido».
export function guiaPendiente(estudio: Pick<Estudio, "guiasVistas">, seccion: string): boolean {
  return Boolean(GUIAS[seccion]) && !(estudio.guiasVistas ?? []).includes(seccion);
}
