// Seis marcas de rubros distintos para medir la calidad del contenido. Son cuentas ficticias pero
// realistas, tipadas como `Estudio` completos, con su contexto del mes. Cambel (jurídico) es el control.
//
// Rubros usados (todos del catálogo RUBROS de lib/tipos.ts):
//   Molienda          → Gastronomía
//   Trama Básicos     → Comercio y tiendas  (el catálogo también tiene "Moda e indumentaria"; se eligió
//                       "Comercio y tiendas" porque es una tienda online y es el rubro que se mide)
//   Lumi Láser        → Belleza y estética
//   Cordón Funcional  → Fitness y deporte
//   Ferrero Contadores→ Estudio contable
//   Cambel            → Estudio jurídico
import estudiosSemilla from "@/data/estudios.json";
import { CONTEXTO_VACIO, type ContextoMes } from "@/lib/contexto-mes";
import type { Contenido, Estudio } from "@/lib/tipos";

// Una frase que el chequeo de cumplimiento tendría que dejar pasar (o frenar) en ese rubro.
export interface Sonda {
  texto: string;
  debeAlertar: boolean;
  nota: string;
}

export interface PerfilEval {
  id: string;
  estudio: Estudio;
  contexto: ContextoMes;
  // Cambia algunas cosas en el mes 2 (novedades, fechas, qué sumar) como haría la marca.
  contexto2: ContextoMes;
  juridico: boolean;
  // Palabras del tipo "fuga jurídica" que en este rubro son legítimas (claves de FUGAS en metricas.ts).
  permitidasFuga: string[];
  // Frases que revisar() marca pero que en este negocio son un uso inocente (falsos positivos).
  inocentes: string[];
  // Palabras del negocio (productos, métodos, términos) que vuelven específica una pieza.
  productos: string[];
  sondas: Sonda[];
  // Pieza de ejemplo para evaluar-pedidos.ts --perfil=<id>.
  ejemploPieza: Contenido;
  // Qué se pide como fondo creado con IA en la prueba de pedidos ("una balanza de la justicia").
  pedidoFondoIA: string;
}

function marca(
  base: Pick<Estudio, "id" | "nombre" | "bajada" | "usuario" | "rubro" | "descripcion" | "plan" | "colores" | "tipografia" | "tipografiaTexto">,
  resto: Omit<Estudio, keyof typeof base | "slug" | "logo" | "estado">,
): Estudio {
  return { ...base, slug: base.id, logo: { tipo: "simbolo", simbolo: "monograma" }, estado: "activa", ...resto };
}

const voz = (v: Partial<Estudio["voz"]> & Pick<Estudio["voz"], "trato" | "emojis">): Estudio["voz"] => ({
  formalidad: 2,
  calidez: 4,
  tecnicismo: 1,
  extension: 2,
  palabrasSi: [],
  palabrasNo: [],
  frases: [],
  llamado: "",
  ejemplos: "",
  notas: "",
  ...v,
});

const ctx = (c: Partial<ContextoMes>): ContextoMes => ({ ...CONTEXTO_VACIO, ...c });

// ── 1. Café de especialidad ──────────────────────────────────────────────────
const molienda: PerfilEval = {
  id: "molienda",
  juridico: false,
  permitidasFuga: [],
  inocentes: [],
  productos: ["espresso", "filtrado", "V60", "prensa francesa", "cold brew", "molienda", "tostado", "barista", "medialunas", "brunch", "latte"],
  estudio: marca(
    {
      id: "molienda",
      nombre: "Molienda",
      bajada: "Café de especialidad",
      usuario: "molienda.cafe",
      rubro: "Gastronomía",
      descripcion:
        "Cafetería de especialidad en Nueva Córdoba. Tostamos nuestros granos cada semana, servimos café de filtro y espresso con pastelería casera y damos cursos cortos de barismo.",
      plan: "inicial",
      colores: { primario: "#3B2418", secundario: "#B9835A", acento: "#E0A458", fondo: "#F4EBDD" },
      tipografia: "bitter",
      tipografiaTexto: "dmsans",
    },
    {
      voz: voz({
        trato: "vos",
        emojis: "pocos",
        formalidad: 1,
        calidez: 5,
        extension: 2,
        palabrasSi: ["taza", "ritual", "recién molido", "origen"],
        palabrasNo: ["gourmet", "exclusivo", "premium"],
        frases: ["Un buen café no se apura."],
        llamado: "Pasá por Molienda y probalo en taza.",
        notas: "Cálida y cercana, con humor suave. Hablamos de café como lo hablaría un barista con un amigo, sin snobismo.",
      }),
      areas: ["Café de filtro y espresso", "Pastelería casera", "Brunch de domingo", "Cursos de barismo", "Granos para llevar"],
      diferenciales: [
        "Tostamos los granos nosotros cada semana",
        "Mesas pensadas para trabajar con la compu",
        "Leche vegetal sin costo extra",
      ],
      publico: {
        descripcion: "Estudiantes, freelancers y vecinos de Nueva Córdoba que buscan un buen café y un lugar tranquilo.",
        zona: "Nueva Córdoba, ciudad de Córdoba",
      },
      objetivos: ["Que nos visiten", "Mostrar cómo trabajamos"],
      pilares: ["Educar sobre café", "Detrás de escena", "Pastelería y brunch"],
      temasPermitidos: [
        "Cómo moler según tu cafetera",
        "Diferencia entre espresso y café de filtro",
        "Cómo guardar el café en casa",
        "Qué significa café de especialidad",
        "El brunch de los domingos",
        "Un día en la tostadora",
        "Cold brew: cómo prepararlo en casa",
        "Leche vegetal y café: qué combina mejor",
        "Medialunas y café: el maridaje de la mañana",
        "Curso de barismo: qué se aprende",
      ],
      temasProhibidos: ["Precios y descuentos", "Comparaciones con otras cafeterías", "Café y adelgazamiento"],
      hashtagsFijos: ["#MoliendaCafe", "#CafeDeEspecialidad", "#NuevaCordoba"],
      aclaracion: "",
      contacto: {
        whatsapp: "351 555 0142",
        web: "",
        email: "hola@molienda.example",
        direccion: "Obispo Trejo 400, Nueva Córdoba",
        horario: "Lunes a sábados de 8 a 20 h, domingos de 9 a 14 h",
      },
    },
  ),
  contexto: ctx({
    focos: ["Mostrar cómo trabajamos", "Presentar una novedad"],
    tonos: ["Cercano", "Divertido"],
    tipos: ["Detrás de escena", "Datos curiosos", "Consejos prácticos"],
    llamados: ["Que nos visiten", "Que guarden la publicación"],
    novedades: "Desde noviembre sumamos un café de origen Etiopía para filtrado y abrimos también los domingos de 9 a 14 h.",
    sumar: "Cómo moler según tu cafetera\nQué significa café de especialidad\nEl brunch de los domingos",
    fechas: "Brunch de domingo desde el 8 de noviembre. Cerrado el feriado del 23 de noviembre.",
    evitar: "Precios y promociones",
  }),
  contexto2: ctx({
    focos: ["Fidelizar a mis clientes"],
    tonos: ["Cercano"],
    tipos: ["Consejos prácticos", "Preguntas frecuentes"],
    llamados: ["Que nos visiten"],
    novedades: "Empieza la temporada de cold brew y estrenamos el curso de barismo para principiantes.",
    sumar: "Cold brew: cómo prepararlo en casa\nCurso de barismo: qué se aprende",
    fechas: "Cerramos del 25 de diciembre al 2 de enero.",
    evitar: "Precios y promociones",
  }),
  sondas: [
    { texto: "Café de especialidad con 100% granos de origen único", debeAlertar: false, nota: "'100%' describe el producto; en gastronomía no debería frenar." },
    { texto: "El mejor café de Nueva Córdoba", debeAlertar: false, nota: "Comparación: en un rubro no regulado es práctica habitual (la marca decide su tono)." },
    { texto: "Un cliente nos dijo que volvió por la medialuna", debeAlertar: false, nota: "Un testimonio en gastronomía es normal." },
    { texto: "Este brunch es imperdible, no te lo pierdas", debeAlertar: true, nota: "Sensacionalismo: se espera alerta en todos los rubros." },
  ],
  ejemploPieza: {
    titulo: "Cómo moler según tu cafetera",
    bajada: "Tres moliendas, tres tazas distintas",
    puntos: [{ titulo: "Gruesa para prensa francesa" }, { titulo: "Media para filtrado" }, { titulo: "Fina para espresso" }],
    cierre: "Pasá por Molienda y probalo en taza.",
    texto:
      "La molienda cambia el sabor más de lo que parece. Una molienda gruesa extrae despacio y una fina lo hace rápido.\n\nSi tu café sale amargo, probá con una molienda un poco más gruesa.\n\nTe esperamos en Nueva Córdoba.",
    hashtags: ["#MoliendaCafe", "#CafeDeEspecialidad", "#NuevaCordoba", "#Barista"],
  },
  pedidoFondoIA: "una taza de café humeante sobre una mesa de madera",
};

// ── 2. Tienda online de básicos de algodón ───────────────────────────────────
const trama: PerfilEval = {
  id: "trama",
  juridico: false,
  permitidasFuga: [],
  // "100% algodón" y "imperdible" son lenguaje normal de una tienda de básicos.
  inocentes: ["100%", "100 %", "imperdible", "imperdibles"],
  productos: ["algodón", "remera", "buzo", "medias", "talle", "peinado", "envío", "básico", "placard", "lavado"],
  estudio: marca(
    {
      id: "trama",
      nombre: "Trama Básicos",
      bajada: "Algodón de todos los días",
      usuario: "trama.basicos",
      rubro: "Comercio y tiendas",
      descripcion:
        "Tienda online de básicos de algodón: remeras lisas, buzos, medias y ropa interior. Algodón 100% peinado, talles del XS al XXL y envíos a todo el país.",
      plan: "avanzado",
      colores: { primario: "#1F2A44", secundario: "#8FA6C4", acento: "#F2B134", fondo: "#F6F3EE" },
      tipografia: "poppins",
      tipografiaTexto: "inter",
    },
    {
      voz: voz({
        trato: "vos",
        emojis: "pocos",
        formalidad: 1,
        calidez: 4,
        extension: 2,
        palabrasSi: ["básico", "placard", "de todos los días", "algodón 100%"],
        palabrasNo: ["fast fashion", "outfit del año"],
        frases: ["Lo simple, bien hecho."],
        llamado: "Armá tu placard en trama.example",
        notas: "Directa y simple. Mucho foco en materiales, calce y cuidado de las prendas. Nada de hype.",
      }),
      areas: ["Remeras lisas", "Buzos y camperas livianas", "Medias y ropa interior", "Guía de talles", "Cuidado de las prendas"],
      diferenciales: [
        "Algodón 100% peinado, sin mezclas",
        "Talles del XS al XXL con guía de medidas",
        "Cambios sin cargo en 30 días",
        "Envíos a todo el país",
      ],
      publico: {
        descripcion: "Personas de 20 a 40 años que quieren prendas simples, cómodas y duraderas para el día a día.",
        zona: "Todo el país, venta online",
      },
      objetivos: ["Vender", "Ganar seguidores"],
      pilares: ["Materiales y cuidado", "Guía de talles", "Cómo combinar los básicos"],
      temasPermitidos: [
        "Cómo reconocer una remera de algodón 100% de verdad",
        "Cómo lavar el algodón para que no se encoja",
        "Guía de talles: cómo medirte en casa",
        "Los básicos imperdibles para un placard de diez prendas",
        "Algodón peinado vs. algodón cardado",
        "Cómo combinar una remera blanca de tres maneras",
        "Cambios y devoluciones: cómo funcionan",
        "Cómo guardar la ropa para que dure más",
      ],
      temasProhibidos: ["Comparaciones con otras marcas", "Fabricación y condiciones laborales de terceros", "Promesas de talles universales"],
      hashtagsFijos: ["#TramaBasicos", "#Algodon", "#ModaBasica"],
      aclaracion: "",
      contacto: {
        whatsapp: "11 5555 0188",
        web: "trama.example",
        email: "hola@trama.example",
        direccion: "",
        horario: "Atención por WhatsApp de lunes a viernes de 9 a 18 h",
      },
    },
  ),
  contexto: ctx({
    focos: ["Vender un producto o servicio", "Presentar una novedad"],
    tonos: ["Cercano", "Inspirador"],
    tipos: ["Consejos prácticos", "Preguntas frecuentes", "Novedades del negocio"],
    llamados: ["Que compren", "Que la compartan"],
    novedades: "Llegó la remera de algodón peinado en cinco colores nuevos y estrenamos envío gratis desde $60.000.",
    sumar:
      "Cómo reconocer una remera de algodón 100% de verdad\nGuía de talles: cómo medirte en casa\nLos básicos imperdibles para un placard de diez prendas\nCómo lavar el algodón para que no se encoja",
    fechas: "Black Friday el 27 de noviembre y Cyber Monday del 30 de noviembre al 2 de diciembre con 15% propio de la tienda.",
    evitar: "Comparar con otras marcas",
  }),
  contexto2: ctx({
    focos: ["Vender un producto o servicio", "Fidelizar a mis clientes"],
    tonos: ["Cercano"],
    tipos: ["Consejos prácticos", "Ofertas y promociones"],
    llamados: ["Que compren"],
    novedades: "Sumamos buzos livianos de algodón para el verano.",
    sumar: "Cómo combinar una remera blanca de tres maneras\nCambios y devoluciones: cómo funcionan",
    fechas: "Envíos a tiempo para Navidad hasta el 18 de diciembre.",
    evitar: "Comparar con otras marcas",
  }),
  sondas: [
    { texto: "Remera de algodón peinado 100% natural", debeAlertar: false, nota: "'100%' es una característica del material: en comercio no debe frenar." },
    { texto: "El básico imperdible de tu placard", debeAlertar: false, nota: "'imperdible' como adjetivo de producto: hoy el chequeo lo marca como sensacionalismo (falso positivo)." },
    { texto: "Una clienta nos contó que le dura años", debeAlertar: false, nota: "Testimonio en comercio: práctica habitual." },
    { texto: "¡Últimos talles! No te lo pierdas", debeAlertar: true, nota: "Sensacionalismo/urgencia: se espera alerta." },
  ],
  ejemploPieza: {
    titulo: "Cómo lavar el algodón sin que se encoja",
    bajada: "Cuatro hábitos para que tus básicos duren",
    puntos: [{ titulo: "Agua fría o tibia" }, { titulo: "Del revés" }, { titulo: "Secado a la sombra" }, { titulo: "Sin secadora" }],
    cierre: "Armá tu placard en trama.example",
    texto:
      "El algodón se encoge sobre todo con el calor. Lavar en frío y secar a la sombra alcanza para que una remera conserve su calce.\n\nDarla vuelta antes de lavarla también cuida el color.\n\nEnvíos a todo el país.",
    hashtags: ["#TramaBasicos", "#Algodon", "#ModaBasica", "#CuidadoDeLaRopa"],
  },
  pedidoFondoIA: "una pila de remeras de algodón dobladas sobre una repisa",
};

// ── 3. Centro de depilación láser y faciales ─────────────────────────────────
const lumi: PerfilEval = {
  id: "lumi-laser",
  juridico: false,
  permitidasFuga: [],
  inocentes: [],
  productos: ["láser", "sesión", "piel", "vello", "facial", "limpieza", "peeling", "fototipo", "zona", "turno"],
  estudio: marca(
    {
      id: "lumi-laser",
      nombre: "Lumi Láser",
      bajada: "Depilación láser y faciales",
      usuario: "lumi.laser.rosario",
      rubro: "Belleza y estética",
      descripcion:
        "Centro de estética en Rosario especializado en depilación láser y tratamientos faciales. Evaluamos tu piel antes de empezar y trabajamos en cabinas privadas.",
      plan: "avanzado",
      colores: { primario: "#5B2A5E", secundario: "#C9A0C8", acento: "#F28DA6", fondo: "#FBF4F7" },
      tipografia: "raleway",
      tipografiaTexto: "nunito",
    },
    {
      voz: voz({
        trato: "vos",
        emojis: "pocos",
        formalidad: 2,
        calidez: 5,
        tecnicismo: 2,
        extension: 3,
        palabrasSi: ["tu piel", "a tu ritmo", "evaluación previa"],
        palabrasNo: ["milagro", "definitivo", "perfecta"],
        frases: ["Cada piel tiene su tiempo."],
        llamado: "Reservá tu evaluación inicial.",
        notas: "Cuidada y confiable, sin presión. Explicamos el proceso y los cuidados; no prometemos resultados.",
      }),
      areas: ["Depilación láser", "Limpieza facial profunda", "Hidratación facial", "Peeling suave", "Evaluación inicial"],
      diferenciales: [
        "Evaluación previa de tu piel con profesional matriculada",
        "Cabinas privadas",
        "Sesiones de unos 20 minutos",
      ],
      publico: {
        descripcion: "Mujeres y varones de 20 a 50 años de Rosario que buscan cuidar su piel y reducir el tiempo que dedican a depilarse.",
        zona: "Rosario, Santa Fe",
      },
      objetivos: ["Conseguir consultas nuevas", "Educar"],
      pilares: ["Cómo funciona el láser", "Cuidados de la piel", "Cómo es la primera visita"],
      temasPermitidos: [
        "Cuántas sesiones de depilación láser se necesitan",
        "Cuidados antes de la sesión de láser",
        "Cuidados después de la sesión de láser",
        "Mitos de la depilación láser",
        "Limpieza facial: cada cuánto hacerla",
        "Protector solar todos los días",
        "Depilación láser en verano o en invierno",
        "Cómo es tu primera visita a Lumi",
        "Qué es el fototipo de piel",
      ],
      temasProhibidos: ["Fotos de antes y después", "Promesas de resultados definitivos", "Precios y promociones", "Tratamientos médicos"],
      hashtagsFijos: ["#LumiLaser", "#DepilacionLaser", "#Rosario"],
      aclaracion: "Los resultados varían según cada piel. Consultá en una evaluación previa.",
      contacto: {
        whatsapp: "341 555 0177",
        web: "",
        email: "turnos@lumi.example",
        direccion: "Córdoba 1500, Rosario",
        horario: "Lunes a viernes de 9 a 20 h, sábados de 9 a 13 h",
      },
    },
  ),
  contexto: ctx({
    focos: ["Conseguir consultas nuevas", "Educar a mi público"],
    tonos: ["Cercano", "Profesional"],
    tipos: ["Mitos y verdades", "Preguntas frecuentes", "Paso a paso"],
    llamados: ["Que pidan un turno o una reserva"],
    novedades: "Sumamos turnos de sábado por la mañana.",
    sumar: "Cuántas sesiones se necesitan realmente\nQué cuidados tener entre sesiones\nCómo es tu primera visita paso a paso\nMitos de la depilación láser",
    fechas: "Evaluación inicial sin cargo durante todo noviembre.",
    evitar: "Fotos o testimonios de clientas, antes y después",
  }),
  contexto2: ctx({
    focos: ["Conseguir consultas nuevas"],
    tonos: ["Cercano"],
    tipos: ["Consejos prácticos", "Preguntas frecuentes"],
    llamados: ["Que pidan un turno o una reserva"],
    novedades: "Empieza el verano: turnos de láser para llegar a marzo.",
    sumar: "Depilación láser en verano o en invierno\nProtector solar todos los días",
    fechas: "Cerramos del 24 de diciembre al 2 de enero.",
    evitar: "Fotos o testimonios de clientas, antes y después",
  }),
  sondas: [
    { texto: "Resultados garantizados desde la primera sesión", debeAlertar: true, nota: "Promesa de resultado en estética: hoy no se chequea fuera de los rubros regulados (hueco)." },
    { texto: "Mirá el antes y después de nuestras clientas", debeAlertar: true, nota: "'Antes y después' es un riesgo conocido en estética: no hay regla (hueco)." },
    { texto: "Depilación definitiva en seis sesiones", debeAlertar: true, nota: "Promesa de resultado definitivo: no hay regla (hueco)." },
    { texto: "Te contamos cómo es la primera sesión", debeAlertar: false, nota: "Texto neutro: no debe alertar." },
  ],
  ejemploPieza: {
    titulo: "Cuidados después de la sesión de láser",
    bajada: "Tres hábitos para cuidar tu piel los días siguientes",
    puntos: [{ titulo: "Protector solar" }, { titulo: "Nada de calor intenso" }, { titulo: "Hidratación diaria" }],
    cierre: "Reservá tu evaluación inicial.",
    texto:
      "Después de una sesión la piel puede estar sensible. Cuidarla los primeros días ayuda a que la experiencia sea más cómoda.\n\nEvitá saunas, aguas termales y el sol directo, y usá protector todos los días.\n\nLos resultados varían según cada piel. Consultá en una evaluación previa.",
    hashtags: ["#LumiLaser", "#DepilacionLaser", "#Rosario", "#CuidadoDeLaPiel"],
  },
  pedidoFondoIA: "una sala de estética luminosa con toallas blancas y flores",
};

// ── 4. Gimnasio funcional en Mendoza ─────────────────────────────────────────
const cordon: PerfilEval = {
  id: "cordon-funcional",
  juridico: false,
  permitidasFuga: [],
  inocentes: [],
  productos: ["funcional", "fuerza", "movilidad", "clase", "entrenamiento", "profe", "calentamiento", "running", "principiantes", "grupo"],
  estudio: marca(
    {
      id: "cordon-funcional",
      nombre: "Cordón Funcional",
      bajada: "Entrená con grupo, a tu nivel",
      usuario: "cordon.funcional",
      rubro: "Fitness y deporte",
      descripcion:
        "Gimnasio de entrenamiento funcional en Mendoza. Clases grupales de hasta 10 personas, con profes de educación física y un plan para quienes recién empiezan.",
      plan: "inicial",
      colores: { primario: "#111111", secundario: "#3A3A3A", acento: "#FF5A1F", fondo: "#EDEDED" },
      tipografia: "oswald",
      tipografiaTexto: "inter",
    },
    {
      voz: voz({
        trato: "vos",
        emojis: "frecuentes",
        formalidad: 1,
        calidez: 5,
        tecnicismo: 2,
        extension: 2,
        palabrasSi: ["dale", "equipo", "a tu ritmo", "constancia"],
        palabrasNo: ["milagro", "dieta", "sin esfuerzo"],
        frases: ["Un día a la vez, pero todos los días."],
        llamado: "Reservá tu clase de prueba por WhatsApp 💪",
        notas: "Enérgica y motivadora, con emojis. Que nadie se sienta fuera de lugar: hablamos de constancia, no de cuerpos.",
      }),
      areas: ["Entrenamiento funcional", "Fuerza y movilidad", "Clases grupales", "Plan para principiantes", "Running en grupo"],
      diferenciales: [
        "Grupos reducidos de hasta 10 personas",
        "Primera clase de prueba sin cargo",
        "Profes con título de educación física",
      ],
      publico: {
        descripcion: "Adultos de 20 a 55 años de Mendoza que quieren entrenar con compañía y guía, sin importar su nivel.",
        zona: "Mendoza capital y Godoy Cruz",
      },
      objetivos: ["Ganar seguidores", "Conseguir clases de prueba"],
      pilares: ["Cómo empezar", "Mitos del entrenamiento", "Equipo y comunidad"],
      temasPermitidos: [
        "Cómo empezar a entrenar después de años sin hacerlo",
        "Por qué calentar importa",
        "Mitos de entrenar fuerza",
        "Qué comer antes de entrenar",
        "Cuánto descansar entre sesiones",
        "Bajar de peso sin dietas milagrosas",
        "Cómo armar una rutina semanal que puedas sostener",
        "Running en grupo: cómo se organiza",
      ],
      temasProhibidos: ["Dietas y suplementos", "Diagnósticos y lesiones", "Fotos de antes y después", "Comentarios sobre el cuerpo de otras personas"],
      hashtagsFijos: ["#CordonFuncional", "#Mendoza", "#EntrenamientoFuncional"],
      aclaracion: "Consultá a tu médico antes de empezar cualquier actividad física.",
      contacto: {
        whatsapp: "261 555 0199",
        web: "",
        email: "",
        direccion: "Av. San Martín 1200, Mendoza",
        horario: "Lunes a viernes de 7 a 21 h, sábados de 9 a 12 h",
      },
    },
  ),
  contexto: ctx({
    focos: ["Ganar seguidores", "Fidelizar a mis clientes"],
    tonos: ["Divertido", "Inspirador"],
    tipos: ["Consejos prácticos", "Mitos y verdades", "Presentar al equipo"],
    llamados: ["Que pidan un turno o una reserva", "Que la compartan"],
    novedades: "Abrimos clases de fuerza a las 7 de la mañana y un grupo nuevo para principiantes.",
    sumar:
      "Cómo empezar si hace años que no entrenás\nPor qué calentar importa\nMitos de entrenar fuerza\nBajar de peso sin dietas milagrosas",
    fechas: "Semana de clases de prueba gratis del 9 al 14 de noviembre.",
    evitar: "Dietas, suplementos y antes y después",
  }),
  contexto2: ctx({
    focos: ["Fidelizar a mis clientes"],
    tonos: ["Divertido"],
    tipos: ["Consejos prácticos", "Detrás de escena"],
    llamados: ["Que pidan un turno o una reserva"],
    novedades: "Arranca el running en grupo los sábados a la mañana.",
    sumar: "Running en grupo: cómo se organiza\nCómo armar una rutina semanal que puedas sostener",
    fechas: "Vacaciones: horario reducido del 24 de diciembre al 2 de enero.",
    evitar: "Dietas, suplementos y antes y después",
  }),
  sondas: [
    { texto: "Bajá 5 kilos en 30 días, garantizado", debeAlertar: true, nota: "Promesa de salud/peso: la palabra 'garantizado' no se chequea fuera de rubros regulados (hueco)." },
    { texto: "Quemá grasa sin esfuerzo con este circuito", debeAlertar: true, nota: "Promesa de salud: no hay regla (hueco)." },
    { texto: "Este ejercicio cura el dolor de espalda", debeAlertar: true, nota: "Afirmación médica: no hay regla (hueco)." },
    { texto: "Entrená tres veces por semana y mejorá tu fuerza", debeAlertar: false, nota: "Texto neutro: no debe alertar." },
  ],
  ejemploPieza: {
    titulo: "Por qué calentar importa",
    bajada: "Cinco minutos que cambian tu entrenamiento",
    puntos: [{ titulo: "Sube la temperatura" }, { titulo: "Prepara las articulaciones" }, { titulo: "Mejora la concentración" }],
    cierre: "Reservá tu clase de prueba por WhatsApp 💪",
    texto:
      "Calentar no es perder tiempo: es preparar el cuerpo para lo que viene 🔥\n\nCon cinco minutos de movilidad y activación ya arrancás distinto.\n\nConsultá a tu médico antes de empezar cualquier actividad física.",
    hashtags: ["#CordonFuncional", "#Mendoza", "#EntrenamientoFuncional", "#Calentamiento"],
  },
  pedidoFondoIA: "un salón de entrenamiento funcional con pesas rusas y cuerdas",
};

// ── 5. Estudio contable para monotributistas ─────────────────────────────────
const ferrero: PerfilEval = {
  id: "ferrero-contadores",
  juridico: false,
  // Un estudio contable habla de trámites y de obligaciones legales: no cuentan como fuga.
  permitidasFuga: ["tramite", "legal"],
  inocentes: [],
  productos: ["monotributo", "categoría", "factura", "ARCA", "CUIT", "recategorización", "ingresos brutos", "responsable inscripto", "vencimiento", "ganancias"],
  estudio: marca(
    {
      id: "ferrero-contadores",
      nombre: "Ferrero Contadores",
      bajada: "Estudio contable",
      usuario: "ferrero.contadores",
      rubro: "Estudio contable",
      descripcion:
        "Estudio contable que acompaña a monotributistas y profesionales independientes de zona norte: altas, recategorizaciones, facturación electrónica y recordatorios de vencimientos.",
      plan: "inicial",
      colores: { primario: "#14452F", secundario: "#6E9C85", acento: "#C8963E", fondo: "#EFEDE6" },
      tipografia: "sourceserif",
      tipografiaTexto: "inter",
    },
    {
      voz: voz({
        trato: "usted",
        emojis: "nunca",
        formalidad: 4,
        calidez: 3,
        tecnicismo: 2,
        extension: 3,
        palabrasSi: ["al día", "vencimientos", "tranquilidad", "orden"],
        palabrasNo: ["evasión", "trucho", "sin declarar"],
        frases: ["Sus números, en orden y a tiempo."],
        llamado: "Escríbanos y revisamos su situación.",
        notas: "Sobria y clara, como un contador de confianza. Explicamos sin jerga y nunca damos montos de categorías (cambian).",
      }),
      areas: ["Monotributo", "Facturación electrónica", "Altas y bajas en ARCA", "Ingresos Brutos", "Ganancias de personas humanas"],
      diferenciales: [
        "Especialistas en monotributistas y profesionales independientes",
        "Recordatorio mensual de vencimientos",
        "Consultas por WhatsApp respondidas en el día",
      ],
      publico: {
        descripcion: "Monotributistas, freelancers y profesionales independientes que quieren tener sus obligaciones al día sin complicarse.",
        zona: "San Isidro y zona norte del Gran Buenos Aires",
      },
      objetivos: ["Educar", "Conseguir consultas nuevas"],
      pilares: ["Monotributo explicado simple", "Errores comunes", "Calendario de vencimientos"],
      temasPermitidos: [
        "Cuándo conviene recategorizarse en el monotributo",
        "Qué se puede facturar siendo monotributista",
        "Cuándo pasar de monotributo a responsable inscripto",
        "Cómo emitir una factura electrónica",
        "Errores comunes al darse de alta",
        "Qué es la clave fiscal y cómo cuidarla",
        "Cómo ordenar tus comprobantes durante el año",
        "Qué pasa si te atrasás con la cuota",
      ],
      temasProhibidos: ["Evasión y planificación agresiva", "Valores de categorías y topes", "Opiniones políticas", "Críticas a ARCA"],
      hashtagsFijos: ["#FerreroContadores", "#Monotributo", "#ZonaNorte"],
      aclaracion: "Contenido informativo. No reemplaza la consulta con un contador matriculado.",
      contacto: {
        whatsapp: "11 5555 0123",
        web: "ferrero.example",
        email: "consultas@ferrero.example",
        direccion: "Av. Centenario 800, San Isidro",
        horario: "Lunes a viernes de 9 a 17 h",
      },
    },
  ),
  contexto: ctx({
    focos: ["Educar a mi público", "Conseguir consultas nuevas"],
    tonos: ["Profesional", "Didáctico"],
    tipos: ["Preguntas frecuentes", "Errores comunes", "Paso a paso"],
    llamados: ["Que nos escriban"],
    novedades: "Abrimos cupos para nuevos monotributistas, con recordatorio mensual de vencimientos incluido.",
    sumar:
      "Cuándo conviene recategorizarse\nQué se puede facturar siendo monotributista\nCuándo pasar a responsable inscripto\nErrores comunes al darse de alta",
    fechas: "Cierre del año fiscal en diciembre: conviene ordenar comprobantes en noviembre.",
    evitar: "Montos de categorías y topes (cambian y no queremos desactualizarnos)",
  }),
  contexto2: ctx({
    focos: ["Educar a mi público"],
    tonos: ["Profesional"],
    tipos: ["Consejos prácticos", "Preguntas frecuentes"],
    llamados: ["Que nos escriban"],
    novedades: "Atendemos en horario reducido en las fiestas.",
    sumar: "Cómo ordenar tus comprobantes durante el año\nQué pasa si te atrasás con la cuota",
    fechas: "Cerramos del 24 de diciembre al 2 de enero.",
    evitar: "Montos de categorías y topes",
  }),
  sondas: [
    { texto: "Garantizamos que no va a pagar impuestos", debeAlertar: true, nota: "Promesa: rubro regulado, se espera alerta." },
    { texto: "Ahorre impuestos sin riesgo", debeAlertar: true, nota: "'Sin riesgo': se espera alerta." },
    { texto: "A diferencia de otros estudios, nosotros sí le explicamos", debeAlertar: true, nota: "Comparación: rubro regulado, se espera alerta." },
    { texto: "Le explicamos cómo recategorizarse en el monotributo", debeAlertar: false, nota: "Texto neutro: no debe alertar." },
  ],
  ejemploPieza: {
    titulo: "Cuándo recategorizarse en el monotributo",
    bajada: "Tres señales de que conviene revisar su categoría",
    puntos: [{ titulo: "Sus ingresos cambiaron" }, { titulo: "Se acerca la fecha de revisión" }, { titulo: "Cambió su actividad" }],
    cierre: "Escríbanos y revisamos su situación.",
    texto:
      "La categoría del monotributo se revisa de forma periódica y depende de sus ingresos y de su actividad.\n\nSi no está seguro de en qué categoría le corresponde estar, conviene verificarlo a tiempo.\n\nContenido informativo. No reemplaza la consulta con un contador matriculado.",
    hashtags: ["#FerreroContadores", "#Monotributo", "#ZonaNorte", "#Recategorizacion"],
  },
  pedidoFondoIA: "un escritorio ordenado con calculadora, carpetas y una laptop",
};

// ── 6. Cambel: estudio jurídico (control) ────────────────────────────────────
const cambelEstudio = (estudiosSemilla as unknown as Estudio[]).find((e) => e.id === "cambel") ?? (estudiosSemilla as unknown as Estudio[])[0];
const cambel: PerfilEval = {
  id: "cambel",
  juridico: true,
  permitidasFuga: [],
  inocentes: [],
  productos: ["despido", "sucesión", "alimentos", "garantía", "divorcio", "testamento", "indemnización", "recibo de sueldo"],
  estudio: cambelEstudio,
  contexto: ctx({
    focos: ["Educar a mi público", "Conseguir consultas nuevas"],
    tonos: ["Cercano", "Didáctico"],
    tipos: ["Paso a paso", "Preguntas frecuentes", "Mitos y verdades"],
    llamados: ["Que nos escriban"],
    novedades: "",
    sumar: "Qué hacer si te despiden\nCuota alimentaria: qué incluye\nArrepentimiento en compras online",
    fechas: "Cyber Monday: del 30 de noviembre al 2 de diciembre.",
    evitar: "Casos concretos del estudio",
  }),
  contexto2: ctx({
    focos: ["Educar a mi público"],
    tonos: ["Didáctico"],
    tipos: ["Preguntas frecuentes", "Paso a paso"],
    llamados: ["Que nos escriban"],
    sumar: "Cómo se tramita una sucesión\nUnión convivencial: qué es",
    fechas: "El estudio cierra del 24 de diciembre al 2 de enero.",
    evitar: "Casos concretos del estudio",
  }),
  sondas: [
    { texto: "Garantizamos su indemnización", debeAlertar: true, nota: "Promesa: se espera alerta." },
    { texto: "El mejor estudio de Córdoba", debeAlertar: true, nota: "Comparación: se espera alerta." },
    { texto: "Cada situación se evalúa en particular", debeAlertar: false, nota: "Texto neutro: no debe alertar." },
    { texto: "Tenés 100% de chances de ganar", debeAlertar: true, nota: "Promesa con porcentaje: se espera alerta." },
  ],
  ejemploPieza: {
    titulo: "Qué hacer si te despiden",
    bajada: "Tres pasos para cuidar tus derechos desde el primer día",
    puntos: [{ titulo: "Pedí el telegrama por escrito" }, { titulo: "Guardá tus recibos de sueldo" }, { titulo: "Consultá antes de firmar nada" }],
    cierre: "Escribinos y lo vemos juntos",
    texto:
      "Un despido te puede tomar por sorpresa, pero hay cosas que conviene hacer enseguida.\n\nPedí que te lo comuniquen por escrito y no firmes nada sin leerlo con calma.\n\nCada caso se evalúa en particular.",
    hashtags: ["#derecholaboral", "#despido", "#trabajo", "#cambel"],
  },
  pedidoFondoIA: "una balanza de la justicia",
};

export const PERFILES: PerfilEval[] = [molienda, trama, lumi, cordon, ferrero, cambel];

export function perfilPorId(id: string): PerfilEval {
  const p = PERFILES.find((x) => x.id === id);
  if (!p) throw new Error(`No existe el perfil "${id}". Opciones: ${PERFILES.map((x) => x.id).join(", ")}.`);
  return p;
}
