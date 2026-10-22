import { formatoPesos, MARCAS_MINIMAS, precioCm, PRECIO_PLAN } from "@/lib/precios";
import { PLANES, type Estudio, type Pieza, type Plan, type Trato } from "@/lib/tipos";

export const NOMBRE = "Posty";

// Datos que todavía no están definidos. Mientras un valor esté vacío, la página
// muestra una marca "Falta" en su lugar; al completarlo desaparece sola.

// Precio mensual de cada plan, tal como se quiere mostrar. Ej.: "$ 45.000".
export const PRECIOS: Record<Plan, string> = { inicial: formatoPesos(PRECIO_PLAN.inicial), avanzado: formatoPesos(PRECIO_PLAN.avanzado) };

// WhatsApp de consultas, con código de país y sin signos (549 + código de área + número, sin el 15).
// Solo se ofrece como contacto discreto en el pie: la suscripción se hace en la app (/alta).
export const WHATSAPP = "5493512681910";

// Respuestas de las preguntas frecuentes sobre la suscripción.
export const CONDICIONES = {
  permanencia: "No. Es una suscripción mensual y no hay permanencia mínima: te quedás mientras te sirva.",
  cambioDePlan:
    "Sí, cuando quieras. Lo pedís desde tu perfil, en «Tu plan», y el cambio rige desde tu próximo cobro mensual.",
  cancelacion:
    "Cuando quieras, desde tu perfil, con el botón «Pedir la baja». Queda registrada al instante, sin llamadas ni explicaciones, y no se te vuelve a cobrar. Tu cuenta sigue activa hasta el final del mes que ya pagaste y antes podés descargar todo tu contenido.",
  pago:
    "La cuota mensual se cobra por débito automático con Mercado Pago, sin extras ni sorpresas: pagás el precio de tu plan. La suscripción se realiza mediante Mercado Pago, por lo que es 100% segura.",
  mesGratis:
    "Empezá hoy y probá Posty un mes entero, sin pagar nada. Cuando termine el mes, la suscripción sigue sola con débito automático por Mercado Pago. Si decidís no continuar, pedí la baja desde tu perfil antes de que termine y no se te cobra nada.",
  instagram:
    "No, nunca. Posty no se conecta a tu cuenta de Instagram ni te pide tu usuario o tu contraseña: te entrega cada pieza lista y la subís vos, desde tu celular o tu computadora.",
  fotos:
    "Sí, en el plan Imparable. Cargás fotos de tu equipo, tu local o tus productos y las usamos como fondo de la portada de tus publicaciones, historias y reels, para que el contenido se vea más humano. Elegís cuál va en cada pieza antes de aprobarla.",
};

// Plan "Agencia" (varias marcas): el precio sube con la cantidad de marcas (lib/precios.ts).
// PRECIO_CM es el precio de entrada, con las marcas mínimas.
export const PRECIO_CM = formatoPesos(precioCm(MARCAS_MINIMAS));
export const MARCAS_CM = `Desde ${MARCAS_MINIMAS} marcas. El precio se ajusta según cuántas lleves.`;

// Enlace "Ver la demo" del pie. Vacío para no mostrarlo.
export const DEMO = "/cambel/calendario";

// Todos los botones de suscripción llevan a la inscripción de la app. El plan viaja en la dirección
// para que /alta pueda dejarlo elegido.
export function enlaceInicio(plan?: Plan | "community-manager", marcas?: number, reel?: boolean) {
  if (!plan) return "/alta";
  if (!marcas) return `/alta?plan=${plan}`;
  return `/alta?plan=${plan}&marcas=${marcas}${reel ? "&reel=1" : ""}`;
}

// Contacto por WhatsApp para dudas puntuales (no para suscribirse).
export function enlaceWhatsApp() {
  const mensaje = `Hola, tengo una consulta sobre ${NOMBRE}.`;
  return `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(mensaje)}`;
}

export const PREGUNTAS: { pregunta: string; respuesta: string; falta?: string }[] = [
  { pregunta: "¿Cómo funciona el mes gratis?", respuesta: CONDICIONES.mesGratis },
  { pregunta: "¿Necesitan mi contraseña de Instagram?", respuesta: CONDICIONES.instagram },
  { pregunta: "¿Puedo usar mis propias fotos?", respuesta: CONDICIONES.fotos },
  { pregunta: "¿Cómo pago?", respuesta: CONDICIONES.pago },
  {
    pregunta: `¿${NOMBRE} publica por mí?`,
    respuesta: `No. ${NOMBRE} te entrega cada pieza lista, con la imagen o el video, el texto y los hashtags, y te muestra qué toca publicar cada día. Subirla a tu cuenta queda en tus manos.`,
  },
  {
    pregunta: "¿Quién arma el contenido?",
    respuesta: `${NOMBRE} lo genera con inteligencia artificial a partir del perfil de tu marca. Nada queda listo para publicar hasta que vos lo aprobás.`,
  },
  {
    pregunta: "¿Me sirve si soy community manager?",
    respuesta:
      `Sí, para eso está el plan Agencia: una cuenta por marca y todas desde el mismo panel. En la demo ya se ven dos cuentas de ejemplo, cada una con su perfil, su calendario y su plan. Que una misma persona lleve varias marcas con su propio ingreso es lo próximo que viene.`,
  },
  {
    pregunta: "¿Puedo pedir cambios?",
    respuesta: "Sí. Antes de aprobar una pieza podés pedir cambios o descartarla.",
  },
  {
    pregunta: "¿Qué formatos incluye?",
    respuesta:
      `Publicaciones (posts y carruseles) e historias en los planes de una marca. El plan ${PLANES.avanzado.nombre} suma un reel por mes, animado y con texto en pantalla. Son piezas de diseño con tu marca, como las de los ejemplos.`,
  },
  { pregunta: "¿Hay permanencia mínima?", respuesta: CONDICIONES.permanencia, falta: "si hay permanencia mínima" },
  { pregunta: "¿Puedo cambiar de plan?", respuesta: CONDICIONES.cambioDePlan, falta: "cuándo se puede cambiar de plan" },
  { pregunta: "¿Cómo cancelo la suscripción?", respuesta: CONDICIONES.cancelacion, falta: "cómo se cancela" },
];

// Marcas y piezas de ejemplo. Salvo Posty (cuenta real), son inventadas: muestran cómo cambian las mismas
// plantillas del panel según el perfil de cada marca.
export type PiezaEjemplo = Pick<Pieza, "id" | "formato" | "area" | "contenido">;

export interface Ejemplo {
  marca: Estudio;
  tono: string[];
  post: PiezaEjemplo;
  carrusel: PiezaEjemplo;
  historia: PiezaEjemplo;
  reel: PiezaEjemplo;
  // Solo la cuenta real de Posty: el reel ya es un video hecho.
  video?: string;
  poster?: string;
  // Logo completo (con la palabra) para la ficha, cuando el del perfil es solo el símbolo.
  logoCompleto?: string;
}

function marca(
  datos: Pick<Estudio, "id" | "nombre" | "bajada" | "rubro" | "usuario" | "logo" | "colores" | "tipografia" | "tipografiaTexto">,
  trato: Trato,
): Estudio {
  return {
    ...datos,
    slug: datos.id,
    plan: "avanzado",
    descripcion: "",
    voz: {
      trato,
      formalidad: 3,
      calidez: 3,
      tecnicismo: 1,
      extension: 2,
      emojis: "nunca",
      palabrasSi: [],
      palabrasNo: [],
      frases: [],
      llamado: "",
      ejemplos: "",
      notas: "",
    },
    areas: [],
    diferenciales: [],
    publico: { descripcion: "", zona: "" },
    objetivos: [],
    pilares: [],
    temasPermitidos: [],
    temasProhibidos: [],
    hashtagsFijos: [],
    aclaracion: "",
    contacto: { whatsapp: "", web: "", email: "", direccion: "", horario: "" },
  };
}

// El id de una publicación define cuál de los tres fondos de la marca usa
// (ver variantePorId): "a" el claro, "b" el secundario y "c" el primario.
function pieza(
  id: string,
  formato: Pieza["formato"],
  area: string,
  titulo: string,
  bajada: string,
  puntos: [string, string?][],
  cierre: string,
): PiezaEjemplo {
  return {
    id,
    formato,
    area,
    contenido: {
      titulo,
      bajada,
      puntos: puntos.map(([t, texto]) => ({ titulo: t, texto })),
      cierre,
      texto: "",
      hashtags: [],
    },
  };
}

export const LUMBRE: Ejemplo = {
  marca: marca(
    {
      id: "lumbre",
      nombre: "Lumbre",
      bajada: "Café de especialidad",
      rubro: "Gastronomía",
      usuario: "lumbre.cafe",
      logo: { tipo: "simbolo", simbolo: "asterisco" },
      colores: { primario: "#3A2618", secundario: "#8C4222", acento: "#E0912F", fondo: "#F3E9DA" },
      tipografia: "bitter",
      tipografiaTexto: "dmsans",
    },
    "vos",
  ),
  tono: ["Cálido", "Simple"],
  post: pieza(
    "b",
    "post",
    "Café en casa",
    "Cómo guardar el café para que dure",
    "Tres cuidados simples que cambian la taza.",
    [["En un frasco hermético"], ["Lejos de la luz y del calor"], ["Molido justo antes de prepararlo"]],
    "Pasá por el local y te ayudamos a elegir.",
  ),
  carrusel: pieza(
    "c",
    "carrusel",
    "Guía rápida",
    "Elegí tu café según cómo lo tomás",
    "Una guía corta para pedir sin dudar.",
    [
      ["Espresso", "Corto e intenso. Para tomar solo y sin apuro."],
      ["Flat white", "Café con leche cremosa y poca espuma."],
      ["Filtrado", "Liviano y aromático. Para tazas largas."],
    ],
    "¿Cuál es el tuyo? Te esperamos en la barra.",
  ),
  historia: pieza(
    "c",
    "historia",
    "Esta semana",
    "Lo nuevo en la barra",
    "Tres cosas para probar antes del sábado.",
    [["Café de filtro del mes"], ["Budín de limón"], ["Medialunas de manteca"]],
    "Te esperamos de lunes a sábado.",
  ),
  reel: pieza(
    "c",
    "reel",
    "Paso a paso",
    "Café filtrado en casa, en 3 pasos",
    "Sin máquina y sin vueltas.",
    [
      ["Mojá el filtro", "Le sacás el gusto a papel y entibiás la taza."],
      ["Agua antes de hervir", "Si llegó a hervir, esperá un minuto."],
      ["Serví en círculos", "Despacio, del centro hacia afuera."],
    ],
    "Guardalo para tu próximo café.",
  ),
};

export const ALBA: Ejemplo = {
  marca: marca(
    {
      id: "alba",
      nombre: "Alba",
      bajada: "Estética y bienestar",
      rubro: "Belleza y estética",
      usuario: "alba.estetica",
      logo: { tipo: "simbolo", simbolo: "monograma" },
      colores: { primario: "#4A2B3A", secundario: "#E7C6C9", acento: "#C4576A", fondo: "#F8F0EC" },
      tipografia: "playfair",
      tipografiaTexto: "raleway",
    },
    "vos",
  ),
  tono: ["Sereno", "Cercano"],
  post: pieza(
    "b",
    "post",
    "Cuidado diario",
    "Tu rutina de noche en 3 pasos",
    "Corta, para que la puedas sostener.",
    [["Limpieza suave"], ["Hidratación"], ["Descanso"]],
    "Reservá tu turno por mensaje.",
  ),
  carrusel: pieza(
    "c",
    "carrusel",
    "Antes de tu turno",
    "Tu primera visita: cómo prepararte",
    "Tres cosas que hacen que el turno rinda más.",
    [
      ["Vení con la piel limpia", "Sin maquillaje, así arrancamos directo."],
      ["Contanos qué productos usás", "Nos ayuda a elegir el tratamiento."],
      ["Llegá diez minutos antes", "Para empezar sin apuro."],
    ],
    "¿Dudas? Escribinos antes de tu turno.",
  ),
  historia: pieza(
    "c",
    "historia",
    "Agenda",
    "Turnos de la semana",
    "Quedan lugares a la tarde.",
    [["Martes y jueves"], ["De 15 a 19 h"], ["Reservas por mensaje"]],
    "Escribinos y te guardamos el lugar.",
  ),
  reel: pieza(
    "c",
    "reel",
    "Cómo trabajamos",
    "Qué incluye una sesión",
    "De principio a fin, sin sorpresas.",
    [
      ["Diagnóstico", "Miramos tu piel y te escuchamos."],
      ["Tratamiento", "Elegido para vos y sin apuro."],
      ["Cuidados para casa", "Te llevás una rutina simple."],
    ],
    "Reservá tu turno por mensaje.",
  ),
};

export const NOGAL: Ejemplo = {
  marca: marca(
    {
      id: "nogal",
      nombre: "Nogal",
      bajada: "Propiedades",
      rubro: "Inmobiliaria",
      usuario: "nogal.propiedades",
      logo: { tipo: "simbolo", simbolo: "monograma" },
      colores: { primario: "#1D3B33", secundario: "#4F7566", acento: "#C98A1E", fondo: "#EEF1EA" },
      tipografia: "poppins",
      tipografiaTexto: "poppins",
    },
    "vos",
  ),
  tono: ["Claro", "Directo"],
  post: pieza(
    "b",
    "post",
    "Para vender",
    "Antes de publicar tu casa",
    "Tres detalles que ayudan a mostrarla mejor.",
    [["Ordená y despejá los ambientes"], ["Sacá las fotos con luz de día"], ["Tené los papeles a mano"]],
    "Pedinos una tasación.",
  ),
  carrusel: pieza(
    "c",
    "carrusel",
    "Para alquilar",
    "Visitás un departamento: qué mirar",
    "Una lista corta para no olvidarte de nada.",
    [
      ["Luz y ventilación", "Fijate a qué hora entra el sol y si corre aire."],
      ["Presión de agua", "Abrí las canillas y probá la ducha."],
      ["Ruidos", "Volvé en otro horario y escuchá."],
    ],
    "¿Buscás alquilar? Escribinos.",
  ),
  historia: pieza(
    "c",
    "historia",
    "Nuevo ingreso",
    "Dos ambientes con balcón",
    "Luminoso y a metros de la plaza.",
    [["Dos ambientes"], ["Balcón al frente"], ["Apto profesional"]],
    "Pedí los datos por mensaje.",
  ),
  reel: pieza(
    "c",
    "reel",
    "Paso a paso",
    "Así es una tasación",
    "Qué hacemos y en qué orden.",
    [
      ["Visita", "Recorremos la propiedad con vos."],
      ["Comparación", "Miramos propiedades parecidas de la zona."],
      ["Informe", "Te entregamos un valor sugerido."],
    ],
    "Pedí la tuya por mensaje.",
  ),
};

export const TILO: Ejemplo = {
  marca: marca(
    {
      id: "tilo",
      nombre: "Estudio Tilo",
      bajada: "Contadores",
      rubro: "Estudio contable",
      usuario: "estudiotilo",
      logo: { tipo: "simbolo", simbolo: "monograma" },
      colores: { primario: "#13243A", secundario: "#2F6F8F", acento: "#2FA89A", fondo: "#EAEEF2" },
      tipografia: "inter",
      tipografiaTexto: "inter",
    },
    "usted",
  ),
  tono: ["Formal", "Preciso"],
  post: pieza(
    "b",
    "post",
    "Orden",
    "Qué papeles conviene guardar de su negocio",
    "Tres carpetas que ahorran dolores de cabeza.",
    [["Facturas de compra y de venta"], ["Comprobantes de pago"], ["Contratos y presupuestos"]],
    "Consulte por su caso.",
  ),
  carrusel: pieza(
    "c",
    "carrusel",
    "Emprender",
    "Antes de abrir su negocio",
    "Tres decisiones para tomar con tiempo.",
    [
      ["Qué va a vender", "Productos, servicios o las dos cosas."],
      ["Con quién", "Solo o con socios. Conviene dejarlo por escrito."],
      ["Cómo va a cobrar", "Efectivo, transferencia o tarjeta. Defínalo antes de empezar."],
    ],
    "Agende una consulta inicial.",
  ),
  historia: pieza(
    "c",
    "historia",
    "Recordatorio",
    "Fin de mes: revise sus comprobantes",
    "Un repaso corto evita olvidos.",
    [["Ventas del mes"], ["Gastos del mes"], ["Pagos pendientes"]],
    "Escríbanos si tiene dudas.",
  ),
  reel: pieza(
    "c",
    "reel",
    "En simple",
    "Tres hábitos para ordenar sus cuentas",
    "Simples, para sostener todo el año.",
    [
      ["Separe las cuentas", "Una para el negocio y otra personal."],
      ["Anote todo", "Ingresos y gastos, el mismo día."],
      ["Revise cada semana", "Un rato fijo alcanza."],
    ],
    "Consulte por su caso.",
  ),
};

// Cuenta propia de Posty (@posty.ok): piezas reales del plan de lanzamiento, ya diseñadas (placas) en el
// depósito público de Supabase. shortcut: si se mueven o borran esos archivos hay que actualizar la URL.
const REAL = "https://zhsbwjdqwgbugnsdnpdp.supabase.co/storage/v1/object/public/fotos/posty/plan-lanzamiento";
const placas = (id: string, n: number) => Array.from({ length: n }, (_, i) => `${REAL}/${id}/0${i + 1}.png`);
const conPlacas = (p: PiezaEjemplo, id: string, n: number): PiezaEjemplo => ({
  ...p,
  contenido: { ...p.contenido, placas: placas(id, n) },
});

export const POSTY: Ejemplo = {
  marca: marca(
    {
      id: "posty",
      nombre: "Posty",
      bajada: "Contenido para redes",
      rubro: "Posty",
      usuario: "posty.ok",
      logo: { tipo: "imagen", src: "/marca/logo/posty-isotipo-blanco.svg" },
      colores: { primario: "#1F3A34", secundario: "#FF6B4A", acento: "#FFC857", fondo: "#FFF6EC" },
      tipografia: "poppins",
      tipografiaTexto: "inter",
    },
    "vos",
  ),
  tono: ["Cercano", "Directo"],
  logoCompleto: "/marca/logo/posty-logo-horizontal-blanco.svg",
  post: conPlacas(pieza("posty-lf03", "post", "Lanzamiento", "¿Cuántas veces dijiste “mañana subo algo”?", "", [], ""), "posty-lf03", 1),
  carrusel: conPlacas(pieza("posty-lf01", "carrusel", "Lanzamiento", "Hola. Somos Posty.", "", [], ""), "posty-lf01", 7),
  historia: conPlacas(pieza("posty-ld1", "historia", "Lanzamiento", "Cómo funciona", "", [], ""), "posty-ld1", 6),
  reel: pieza("posty-lr01", "reel", "Lanzamiento", "¿Cuántas veces dijiste “mañana subo algo”?", "", [], ""),
  video: `${REAL}/posty-lr01/reel.mp4`,
  poster: `${REAL}/posty-lr01/portada.jpg`,
};

// ALBA (belleza) queda solo para la portada: el selector arranca con Posty y sigue con Gastronomía.
export const EJEMPLOS = [POSTY, LUMBRE, NOGAL, TILO];
