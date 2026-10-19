import type { Categoria } from "@/lib/cumplimiento";
import { normalizar } from "@/lib/texto";
import { RUBROS } from "@/lib/tipos";

// Los 31 rubros de la lista, agrupados en pocos tipos de negocio. Cada tipo dice si el rubro tiene reglas
// de publicidad propias (y cuáles frenan y cuáles solo avisan), cómo se invita a la acción, qué objetivos
// y temas se proponen al arrancar, qué guía recibe la IA y qué ambiente tienen los fondos.
// Es la única fuente: cumplimiento, perfil, planificador, propuesta, alta, ejemplos y fondos la leen de acá.

export type Nivel = "bloquea" | "avisa";

export type TipoNegocio = "profesional" | "salud" | "finanzas" | "comercio" | "gastronomia" | "fitness" | "servicios" | "generico";

type Trato = "vos" | "usted";
const porTrato = <T>(vos: T, usted: T): Record<Trato, T> => ({ vos, usted });

export interface Invitacion {
  // Encabezado del tema de la historia («Consultas», «Reservá»…).
  prefijo: string;
  bajada: Record<Trato, string>;
  puntos: Record<Trato, [string, string, string]>;
  frase: Record<Trato, string>;
}

export interface DefinicionDeTipo {
  id: TipoNegocio;
  nombre: string;
  // Rubros con reglas de publicidad propias: ahí las frases riesgosas frenan la aprobación.
  regulado: boolean;
  // Nivel de cada regla. Lo que no figura no se revisa.
  niveles: Partial<Record<Categoria, Nivel>>;
  verbos: string[]; // cómo se llama la acción que se busca: consultar, reservar, comprar…
  cierre: Record<Trato, string>; // cierre por defecto cuando la marca no cargó un llamado propio
  invitacion: Invitacion;
  objetivos: string[];
  pilares: string[];
  temas: (marca: string) => string[];
  guia: string; // guía del rubro para la IA (parte estable del sistema)
  ambiente: string; // ambiente de los fondos generados con IA
  // Lo que se espera de las piezas sin IA: etiquetas y servicios típicos para armar un texto neutro.
  consejos: Record<Trato, [string, string][]>;
  bajada: Record<Trato, string>;
}

const PROFESIONAL: DefinicionDeTipo = {
  id: "profesional",
  nombre: "Servicio profesional regulado",
  regulado: true,
  niveles: { promesa: "bloquea", testimonio: "bloquea", comparacion: "bloquea", sensacionalismo: "bloquea" },
  verbos: ["consultar", "escribir", "pedir una orientación"],
  cierre: porTrato("Escribinos y lo vemos juntos.", "Estamos a disposición para asesorarlo."),
  invitacion: {
    prefijo: "Consultas",
    bajada: porTrato("¿Tenés dudas sobre este tema? Escribinos.", "¿Tiene dudas sobre este tema? Escríbanos."),
    puntos: porTrato(["Escribinos", "Contanos tu situación", "Te orientamos"], ["Escríbanos", "Cuéntenos su situación", "Lo orientamos"]),
    frase: porTrato("Si tenés dudas, escribinos.", "Si tiene dudas, escríbanos."),
  },
  objetivos: ["Generar consultas", "Explicar temas en lenguaje claro", "Mostrar cómo trabajamos"],
  pilares: ["Quiénes somos", "Consejos útiles", "Preguntas frecuentes"],
  temas: (marca) => [
    "Quiénes somos y qué hacemos",
    "Cómo trabajamos, paso a paso",
    "Las preguntas que más nos hacen",
    "Un error común y cómo evitarlo",
    "Qué tener en cuenta antes de consultarnos",
    `Detrás de escena: un día en ${marca}`,
  ],
  guia: `Guía del rubro (servicio profesional)
- Explicás temas con lenguaje claro y de forma general: nunca das un consejo para un caso puntual ni prometés un resultado.
- Las piezas educativas (consejos y explicaciones, con los errores que la marca ve en su trabajo, las preguntas que le hacen a ella y cómo lo hace ella) son el centro; un detrás de escena o una presentación del equipo también sirven si no cuentan casos de clientes.
- El llamado a la acción es consultar, escribir o pedir una orientación.
- Datos concretos (plazos, montos, leyes, alícuotas) solo si figuran en el perfil o estás seguro de que están vigentes; si no, explicá la idea sin el número.`,
  ambiente: "madera clara, papel y líneas sobrias, un ambiente de escritorio ordenado y luminoso",
  consejos: {
    vos: [
      ["Informate antes de decidir", "Entender el tema es el primer paso."],
      ["Reuní la información", "Tené a mano los datos y comprobantes que hagan falta."],
      ["Prestá atención a los tiempos", "Decidir con anticipación siempre da más opciones."],
      ["Consultá tu situación", "Los detalles de cada situación cambian la respuesta."],
    ],
    usted: [
      ["Infórmese antes de decidir", "Comprender el tema es el primer paso."],
      ["Reúna la información", "Tenga a mano los datos y comprobantes necesarios."],
      ["Atienda los tiempos", "Decidir con anticipación siempre brinda más opciones."],
      ["Solicite asesoramiento", "Los detalles de cada situación modifican la respuesta."],
    ],
  },
  bajada: porTrato("Lo básico que conviene saber.", "Aspectos generales a tener en cuenta."),
};

const SALUD: DefinicionDeTipo = {
  id: "salud",
  nombre: "Salud y estética",
  regulado: true,
  niveles: {
    promesa: "bloquea",
    testimonio: "bloquea",
    comparacion: "bloquea",
    sensacionalismo: "bloquea",
    salud: "bloquea",
    antesydespues: "bloquea",
  },
  verbos: ["pedir un turno", "reservar", "consultar"],
  cierre: porTrato("Escribinos y reservá tu turno.", "Escríbanos para reservar su turno."),
  invitacion: {
    prefijo: "Turnos",
    bajada: porTrato("¿Querés sacar un turno? Escribinos.", "¿Desea sacar un turno? Escríbanos."),
    puntos: porTrato(["Escribinos", "Elegí un día", "Te esperamos"], ["Escríbanos", "Elija un día", "Lo esperamos"]),
    frase: porTrato("Si querés un turno, escribinos.", "Si desea un turno, escríbanos."),
  },
  objetivos: ["Que pidan turno", "Dar consejos de cuidado", "Mostrar el equipo y el lugar"],
  pilares: ["Cuidado y prevención", "El equipo y el espacio", "Preguntas frecuentes"],
  temas: (marca) => [
    "Quiénes somos y qué hacemos",
    "Cómo es la primera visita",
    "Las preguntas que más nos hacen",
    "Un hábito de cuidado simple",
    "Cuándo conviene pedir un turno",
    `Detrás de escena: un día en ${marca}`,
  ],
  guia: `Guía del rubro (salud, bienestar y estética)
- Informás y acompañás; no prometés curas ni resultados. Nada de "antes y después", de resultados definitivos ni de afirmaciones médicas que la marca no pueda sostener.
- Funcionan las piezas que explican cómo es una visita o un tratamiento, cuidados que se pueden hacer en casa, mitos y verdades, el equipo y el espacio. Un servicio nuevo o un horario nuevo se cuentan en una pieza corta, sin lista.
- El llamado a la acción es pedir un turno, reservar o consultar.
- Precios, duración, cantidad de sesiones y horarios solo si figuran en el perfil o en lo que la marca cuenta del mes.`,
  ambiente: "tonos suaves, luz natural, hojas y texturas limpias que transmiten calma y cuidado",
  consejos: {
    vos: [
      ["Consultá antes de empezar", "Cada persona necesita algo distinto."],
      ["Pedí turno con tiempo", "Así elegís el día que mejor te quede."],
      ["Contá lo que sentís", "Cuanto más claro, mejor te podemos orientar."],
      ["Respetá las indicaciones", "Los cuidados de todos los días hacen la diferencia."],
    ],
    usted: [
      ["Consulte antes de empezar", "Cada persona necesita algo distinto."],
      ["Pida turno con tiempo", "Así elige el día que mejor le quede."],
      ["Cuente lo que siente", "Cuanto más claro, mejor podemos orientarlo."],
      ["Respete las indicaciones", "Los cuidados de todos los días hacen la diferencia."],
    ],
  },
  bajada: porTrato("Lo que conviene saber antes de pedir un turno.", "Lo que conviene saber antes de pedir un turno."),
};

const FINANZAS: DefinicionDeTipo = {
  id: "finanzas",
  nombre: "Finanzas, seguros e inmuebles",
  regulado: true,
  niveles: { promesa: "bloquea", sensacionalismo: "bloquea", testimonio: "avisa", comparacion: "avisa" },
  verbos: ["consultar", "pedir una cotización", "coordinar una visita"],
  cierre: porTrato("Escribinos y lo vemos juntos.", "Estamos a disposición para asesorarlo."),
  invitacion: {
    prefijo: "Consultas",
    bajada: porTrato("¿Querés más información? Escribinos.", "¿Desea más información? Escríbanos."),
    puntos: porTrato(["Escribinos", "Contanos qué necesitás", "Te asesoramos"], ["Escríbanos", "Cuéntenos qué necesita", "Lo asesoramos"]),
    frase: porTrato("Si querés más información, escribinos.", "Si desea más información, escríbanos."),
  },
  objetivos: ["Generar consultas", "Explicar productos y trámites en simple", "Generar confianza"],
  pilares: ["Explicado en simple", "Consejos útiles", "Preguntas frecuentes"],
  temas: (marca) => [
    "Quiénes somos y qué hacemos",
    "Cómo trabajamos, paso a paso",
    "Las preguntas que más nos hacen",
    "Un error común y cómo evitarlo",
    "Qué conviene revisar antes de decidir",
    `Detrás de escena: un día en ${marca}`,
  ],
  guia: `Guía del rubro (finanzas, seguros e inmuebles)
- Explicás con claridad y sin prometer ganancias, rentabilidades ni coberturas "asegurados": nada de "sin riesgo" ni de resultados garantizados.
- Funcionan las piezas que explican un concepto (qué es una póliza, qué mirar de un contrato, cómo funciona un trámite), checklists de qué revisar antes de decidir y respuestas a preguntas frecuentes. Una propiedad o un producto nuevo se presentan en una pieza corta.
- Tasas, cuotas, precios, comisiones y requisitos solo si figuran en el perfil o en lo que la marca cuenta del mes: cambian y son sensibles.
- El llamado a la acción es consultar, pedir una cotización o coordinar una visita.`,
  ambiente: "formas geométricas sobrias y líneas finas, un ambiente de oficina luminosa y ordenada",
  consejos: {
    vos: [
      ["Informate antes de decidir", "Entender las condiciones es el primer paso."],
      ["Compará con calma", "Mirá la letra chica y pedí todo por escrito."],
      ["Prestá atención a los plazos", "Los tiempos cambian las condiciones."],
      ["Consultanos", "Te explicamos las opciones sin apuro."],
    ],
    usted: [
      ["Infórmese antes de decidir", "Comprender las condiciones es el primer paso."],
      ["Compare con calma", "Revise la letra chica y pida todo por escrito."],
      ["Atienda los plazos", "Los tiempos cambian las condiciones."],
      ["Consúltenos", "Le explicamos las opciones sin apuro."],
    ],
  },
  bajada: porTrato("Lo básico que conviene saber antes de decidir.", "Lo básico que conviene saber antes de decidir."),
};

const COMERCIO: DefinicionDeTipo = {
  id: "comercio",
  nombre: "Comercio y moda",
  regulado: false,
  niveles: { sensacionalismo: "avisa" },
  verbos: ["comprar", "pedir", "consultar disponibilidad", "visitar el local"],
  cierre: porTrato("Escribinos y te contamos más.", "Escríbanos y le contamos más."),
  invitacion: {
    prefijo: "Para comprar",
    bajada: porTrato("¿Te gustó? Escribinos y lo coordinamos.", "¿Le gustó? Escríbanos y lo coordinamos."),
    puntos: porTrato(["Escribinos", "Elegí lo que te gusta", "Lo coordinamos"], ["Escríbanos", "Elija lo que le gusta", "Lo coordinamos"]),
    frase: porTrato("Si te gustó, escribinos.", "Si le gustó, escríbanos."),
  },
  objetivos: ["Vender más", "Mostrar productos y novedades", "Que nos escriban para comprar"],
  pilares: ["Productos y novedades", "Consejos de uso", "Detrás de escena"],
  temas: (marca) => [
    "Quiénes somos y qué vendemos",
    "Los productos más elegidos",
    "Lo nuevo que llegó",
    "Cómo comprar y recibir tu pedido",
    "Cómo cuidar y sacarle más provecho",
    `Detrás de escena: cómo trabajamos en ${marca}`,
  ],
  guia: `Guía del rubro (comercio, tiendas y moda)
- Hablás de productos concretos: qué es, para quién, de qué está hecho, cómo se usa o se combina, cómo se cuida.
- Alterná tipos de pieza: lanzamiento o producto destacado, promo o novedad del mes (solo si la marca la cargó), detrás de escena, consejo de uso o de cuidado, y preguntas de compra (envíos, cambios, medios de pago, solo con datos del perfil).
- Precio, stock, talles, colores, descuentos, cuotas, plazos de envío y horarios: solo si figuran en el perfil o en lo que la marca cuenta del mes; si no están, no los menciones ni los inventes.
- Un lanzamiento, una promo o un detrás de escena no necesitan una lista: pueden ser piezas de 0 a 2 puntos.
- El llamado a la acción es comprar, pedir, consultar disponibilidad o visitar el local, según lo que la marca ofrezca.
- Expresiones de venta como "imperdible" o "última oportunidad" se evitan: avisan en el chequeo, aunque no frenan la pieza.`,
  ambiente: "texturas de tela, papel kraft y cartón, una mesa de trabajo de tienda con colores de la marca",
  consejos: {
    vos: [
      ["Mirá bien el producto", "Fijate en los materiales y en cómo está hecho."],
      ["Elegí lo que más te sirve", "Pensá en cómo lo vas a usar todos los días."],
      ["Consultá la disponibilidad", "Escribinos y te decimos qué hay."],
      ["Cuidalo para que dure", "Un buen cuidado alarga su vida."],
    ],
    usted: [
      ["Mire bien el producto", "Fíjese en los materiales y en cómo está hecho."],
      ["Elija lo que más le sirve", "Piense en cómo lo va a usar todos los días."],
      ["Consulte la disponibilidad", "Escríbanos y le decimos qué hay."],
      ["Cuídelo para que dure", "Un buen cuidado alarga su vida."],
    ],
  },
  bajada: porTrato("Lo que conviene mirar antes de elegir.", "Lo que conviene mirar antes de elegir."),
};

const GASTRONOMIA: DefinicionDeTipo = {
  id: "gastronomia",
  nombre: "Gastronomía y turismo",
  regulado: false,
  niveles: { sensacionalismo: "avisa" },
  verbos: ["reservar", "pedir", "visitar"],
  cierre: porTrato("Escribinos y reservá tu mesa.", "Escríbanos para reservar su mesa."),
  invitacion: {
    prefijo: "Reservá o pedí",
    bajada: porTrato("¿Te dio ganas? Escribinos y te esperamos.", "¿Le dieron ganas? Escríbanos y lo esperamos."),
    puntos: porTrato(["Escribinos", "Elegí tu día", "Te esperamos"], ["Escríbanos", "Elija su día", "Lo esperamos"]),
    frase: porTrato("Si te dio ganas, escribinos.", "Si le dieron ganas, escríbanos."),
  },
  objetivos: ["Que vengan al local", "Mostrar el menú y las novedades", "Recibir más pedidos y reservas"],
  pilares: ["La carta y las novedades", "Detrás de escena", "Para compartir"],
  temas: (marca) => [
    "Quiénes somos y qué servimos",
    "El plato o producto estrella",
    "Novedades de la carta",
    "Horarios, ubicación y cómo reservar o pedir",
    "Cómo lo preparamos",
    `Detrás de escena: un día en ${marca}`,
  ],
  guia: `Guía del rubro (gastronomía, turismo y hotelería)
- Hablás de platos, productos, ambientes y momentos concretos: qué se sirve, cómo se prepara, de qué estación es, con qué se acompaña.
- Alterná tipos de pieza: plato o producto destacado, novedad de la carta, promo del día o del mes (solo si la marca la cargó), detrás de escena de la cocina o del equipo, y datos para venir (horarios, reservas, cómo pedir) solo con lo que figura en el perfil.
- Precios, horarios, días de apertura, platos del día y promociones: solo si están en el perfil o en lo que la marca cuenta del mes; no los inventes.
- Un plato nuevo, una promo o un detrás de escena no necesitan lista: pueden ser piezas de 0 a 2 puntos.
- El llamado a la acción es reservar, pedir o visitar.
- Expresiones de venta como "imperdible" o "última oportunidad" se evitan: avisan en el chequeo, aunque no frenan la pieza.`,
  ambiente: "madera, vajilla, mantel de tela y una luz cálida de mesa servida",
  consejos: {
    vos: [
      ["Probá algo distinto", "Animate a pedir lo que todavía no conocés."],
      ["Compartilo", "Muchas cosas se disfrutan más en la mesa grande."],
      ["Preguntanos qué hay hoy", "Escribinos y te contamos."],
      ["Reservá con tiempo", "Así tenés tu lugar asegurado."],
    ],
    usted: [
      ["Pruebe algo distinto", "Anímese a pedir lo que todavía no conoce."],
      ["Compártalo", "Muchas cosas se disfrutan más en la mesa grande."],
      ["Pregúntenos qué hay hoy", "Escríbanos y le contamos."],
      ["Reserve con tiempo", "Así tiene su lugar asegurado."],
    ],
  },
  bajada: porTrato("Lo que se disfruta en la mesa.", "Lo que se disfruta en la mesa."),
};

const FITNESS: DefinicionDeTipo = {
  id: "fitness",
  nombre: "Fitness y educación",
  regulado: true,
  niveles: { promesa: "bloquea", sensacionalismo: "bloquea", salud: "bloquea", testimonio: "avisa", comparacion: "avisa", antesydespues: "avisa" },
  verbos: ["inscribirse", "sumarse", "probar una clase"],
  cierre: porTrato("Escribinos y sumate.", "Escríbanos y súmese."),
  invitacion: {
    prefijo: "Sumate",
    bajada: porTrato("¿Querés empezar? Escribinos.", "¿Quiere empezar? Escríbanos."),
    puntos: porTrato(["Escribinos", "Elegí tu clase", "Empezá cuando quieras"], ["Escríbanos", "Elija su clase", "Empiece cuando quiera"]),
    frase: porTrato("Si querés empezar, escribinos.", "Si quiere empezar, escríbanos."),
  },
  objetivos: ["Sumar alumnos", "Motivar a la comunidad", "Mostrar clases y horarios"],
  pilares: ["Entrenamiento y hábitos", "Clases y horarios", "Comunidad"],
  temas: (marca) => [
    "Quiénes somos y cómo entrenamos",
    "Cómo es una clase, paso a paso",
    "Horarios y cómo inscribirse",
    "Un consejo de entrenamiento",
    "Un ejercicio bien hecho",
    `Detrás de escena: un día en ${marca}`,
  ],
  guia: `Guía del rubro (fitness, deporte y educación)
- Motivás y enseñás: cómo es una clase, un ejercicio o un hábito explicado paso a paso, la rutina de la semana, las novedades de horarios o de cursos.
- No prometés resultados físicos ni de aprendizaje: nada de kilos que se bajan, de "sin esfuerzo", de "garantizado", ni de curar o aliviar dolores o lesiones. Tampoco "antes y después".
- Horarios, cupos, precios, planes, fechas de inicio y duración solo si figuran en el perfil o en lo que la marca cuenta del mes; no los inventes.
- Una clase nueva, una promo de inscripción o un detrás de escena no necesitan lista: pueden ser piezas de 0 a 2 puntos.
- El llamado a la acción es inscribirte, sumarte o probar una clase.`,
  ambiente: "texturas de goma, metal y piso deportivo, con energía y movimiento pero sin personas",
  consejos: {
    vos: [
      ["Empezá de a poco", "Lo importante es sostener el hábito."],
      ["Cuidá la técnica", "Hacerlo bien vale más que hacerlo rápido."],
      ["Descansá y tomá agua", "El cuerpo también necesita recuperarse."],
      ["Probá una clase", "Escribinos y coordinamos."],
    ],
    usted: [
      ["Empiece de a poco", "Lo importante es sostener el hábito."],
      ["Cuide la técnica", "Hacerlo bien vale más que hacerlo rápido."],
      ["Descanse y tome agua", "El cuerpo también necesita recuperarse."],
      ["Pruebe una clase", "Escríbanos y coordinamos."],
    ],
  },
  bajada: porTrato("Lo que conviene saber para entrenar mejor.", "Lo que conviene saber para entrenar mejor."),
};

const SERVICIOS: DefinicionDeTipo = {
  id: "servicios",
  nombre: "Servicios y oficios",
  regulado: false,
  niveles: { sensacionalismo: "avisa", promesa: "avisa" },
  verbos: ["pedir un presupuesto", "consultar", "contratar"],
  cierre: porTrato("Escribinos y te pasamos un presupuesto.", "Escríbanos y le pasamos un presupuesto."),
  invitacion: {
    prefijo: "Presupuestos",
    bajada: porTrato("¿Necesitás algo así? Escribinos.", "¿Necesita algo así? Escríbanos."),
    puntos: porTrato(["Escribinos", "Contanos qué necesitás", "Te respondemos"], ["Escríbanos", "Cuéntenos qué necesita", "Le respondemos"]),
    frase: porTrato("Si necesitás algo así, escribinos.", "Si necesita algo así, escríbanos."),
  },
  objetivos: ["Conseguir presupuestos", "Mostrar cómo trabajamos", "Generar confianza"],
  pilares: ["Cómo trabajamos", "Consejos útiles", "Trabajos y novedades"],
  temas: (marca) => [
    "Quiénes somos y qué hacemos",
    "Cómo trabajamos, paso a paso",
    "Las preguntas que más nos hacen",
    "Un error común y cómo evitarlo",
    "Cómo pedir un presupuesto",
    `Detrás de escena: un día en ${marca}`,
  ],
  guia: `Guía del rubro (servicios y oficios)
- Mostrás el trabajo: cómo se hace, qué materiales o herramientas se usan, qué errores conviene evitar, qué preguntar antes de contratar.
- Alterná tipos de pieza: consejo o explicación, un trabajo o servicio destacado, detrás de escena del equipo, y las preguntas que le hacen a la marca al contratar (plazos, presupuesto, zona, solo con datos del perfil).
- Precios, plazos, garantías, zonas de trabajo y horarios solo si figuran en el perfil o en lo que la marca cuenta del mes; no los inventes.
- Un servicio nuevo, una novedad o un detrás de escena no necesitan lista: pueden ser piezas de 0 a 2 puntos.
- El llamado a la acción es pedir un presupuesto, consultar o contratar.`,
  ambiente: "texturas de materiales de trabajo (madera, metal, cemento) con luz clara y prolija",
  consejos: {
    vos: [
      ["Contanos qué necesitás", "Con los detalles podemos orientarte mejor."],
      ["Pedí un presupuesto", "Así sabés qué incluye antes de decidir."],
      ["Fijate los tiempos", "Coordinar con anticipación evita apuros."],
      ["Preguntá lo que dudes", "Estamos para explicártelo."],
    ],
    usted: [
      ["Cuéntenos qué necesita", "Con los detalles podemos orientarlo mejor."],
      ["Pida un presupuesto", "Así sabe qué incluye antes de decidir."],
      ["Fíjese en los tiempos", "Coordinar con anticipación evita apuros."],
      ["Pregunte lo que dude", "Estamos para explicárselo."],
    ],
  },
  bajada: porTrato("Lo que conviene saber antes de contratar.", "Lo que conviene saber antes de contratar."),
};

// Rubro desconocido o vacío: no se asume nada sobre el negocio.
const GENERICO: DefinicionDeTipo = {
  ...SERVICIOS,
  id: "generico",
  nombre: "Negocio",
  niveles: { sensacionalismo: "avisa" },
  verbos: ["consultar", "escribirnos"],
  ambiente: "tonos suaves y texturas limpias",
};

export const TIPOS: Record<TipoNegocio, DefinicionDeTipo> = {
  profesional: PROFESIONAL,
  salud: SALUD,
  finanzas: FINANZAS,
  comercio: COMERCIO,
  gastronomia: GASTRONOMIA,
  fitness: FITNESS,
  servicios: SERVICIOS,
  generico: GENERICO,
};

const TIPO_DE_RUBRO: Record<string, TipoNegocio> = {
  "Estudio jurídico": "profesional",
  "Estudio contable": "profesional",
  "Salud y bienestar": "salud",
  "Odontología": "salud",
  "Psicología y terapias": "salud",
  "Veterinaria y mascotas": "salud",
  "Belleza y estética": "salud",
  "Seguros y finanzas": "finanzas",
  "Inmobiliaria": "finanzas",
  "Comercio y tiendas": "comercio",
  "Moda e indumentaria": "comercio",
  "Eventos y celebraciones": "comercio",
  "Arte y cultura": "comercio",
  "Diseño y decoración": "comercio",
  "Gastronomía": "gastronomia",
  "Turismo y hotelería": "gastronomia",
  "Fitness y deporte": "fitness",
  "Educación": "fitness",
  "Consultoría y negocios": "servicios",
  "Arquitectura y construcción": "servicios",
  "Hogar y servicios técnicos": "servicios",
  "Automotor": "servicios",
  "Tecnología y software": "servicios",
  "Marketing y comunicación": "servicios",
  "Fotografía y video": "servicios",
  "ONG y fundaciones": "servicios",
  "Agro y campo": "servicios",
  "Industria y producción": "servicios",
  "Logística y transporte": "servicios",
  "Servicios profesionales": "servicios",
  "Otro": "servicios",
};

// Ajustes de algunos rubros dentro de su tipo.
const AJUSTES: Record<string, Partial<Record<Categoria, Nivel>>> = {
  // En el rubro inmobiliario las frases de venta son habituales: avisan, no frenan.
  Inmobiliaria: { sensacionalismo: "avisa" },
  // Educación comparte tipo con fitness, pero sin las reglas de salud: solo avisa.
  Educación: { promesa: "avisa", sensacionalismo: "avisa", salud: "avisa" },
};

const POR_NOMBRE = new Map<string, string>(RUBROS.map((r) => [normalizar(r), r]));
const nombreCanonico = (rubro?: string) => (rubro ? POR_NOMBRE.get(normalizar(rubro)) : undefined);

// Rubro tal como figura en la lista (acepta mayúsculas y tildes distintas); undefined si no es uno de los 31.
export const rubroCanonico = nombreCanonico;

export function tipoDeRubro(rubro?: string): DefinicionDeTipo {
  const canonico = nombreCanonico(rubro);
  return TIPOS[(canonico && TIPO_DE_RUBRO[canonico]) || "generico"];
}

// Nivel de cada regla para un rubro: el del tipo, con los ajustes del rubro encima.
export function nivelesDe(rubro?: string): Partial<Record<Categoria, Nivel>> {
  const canonico = nombreCanonico(rubro);
  return { ...tipoDeRubro(rubro).niveles, ...(canonico ? AJUSTES[canonico] : undefined) };
}

export const esRegulado = (rubro?: string) => tipoDeRubro(rubro).regulado;
export const esJuridico = (rubro?: string) => nombreCanonico(rubro) === "Estudio jurídico";

export const tratoDe = (trato?: string): Trato => (trato === "usted" ? "usted" : "vos");

export const objetivosIniciales = (rubro?: string) => [...tipoDeRubro(rubro).objetivos];
export const pilaresIniciales = (rubro?: string) => [...tipoDeRubro(rubro).pilares];
export const temasIniciales = (rubro: string | undefined, marca: string) => tipoDeRubro(rubro).temas(marca);
export const guiaDelRubro = (rubro?: string) => tipoDeRubro(rubro).guia;
export const ambienteDelRubro = (rubro?: string) => tipoDeRubro(rubro).ambiente;
export const invitacionDe = (rubro?: string) => tipoDeRubro(rubro).invitacion;
export const cierreDe = (rubro: string | undefined, trato?: string) => tipoDeRubro(rubro).cierre[tratoDe(trato)];

// Tabla rubro → tipo, para documentar y para las pruebas.
export const RUBROS_POR_TIPO = (Object.entries(TIPO_DE_RUBRO) as [string, TipoNegocio][]).reduce<Record<TipoNegocio, string[]>>(
  (acc, [rubro, tipo]) => {
    acc[tipo].push(rubro);
    return acc;
  },
  { profesional: [], salud: [], finanzas: [], comercio: [], gastronomia: [], fitness: [], servicios: [], generico: [] },
);

// Más consejos y bajadas por tipo, para que las piezas sin IA de una misma marca no salgan todas iguales.
type Par = [string, string];
const MAS_CONSEJOS: Record<TipoNegocio, Record<Trato, Par[]>> = {
  profesional: {
    vos: [["Guardá lo importante", "Ordená tus papeles y fechas clave."], ["Preguntá sin vergüenza", "Las dudas se aclaran mejor a tiempo."]],
    usted: [["Guarde lo importante", "Ordene sus papeles y fechas clave."], ["Pregunte sin vergüenza", "Las dudas se aclaran mejor a tiempo."]],
  },
  salud: {
    vos: [["Cuidá tu rutina", "Los hábitos chicos suman con el tiempo."], ["Escuchá a tu cuerpo", "Si algo te preocupa, consultá a tiempo."]],
    usted: [["Cuide su rutina", "Los hábitos chicos suman con el tiempo."], ["Escuche a su cuerpo", "Si algo le preocupa, consulte a tiempo."]],
  },
  finanzas: {
    vos: [["Pedí todo por escrito", "Un papel firmado evita malentendidos."], ["Hacé números", "Calculá antes de comprometerte."]],
    usted: [["Pida todo por escrito", "Un papel firmado evita malentendidos."], ["Haga números", "Calcule antes de comprometerse."]],
  },
  comercio: {
    vos: [["Combinalo con lo que ya tenés", "Un buen producto se usa de mil maneras."], ["Fijate el talle o la medida", "Así evitás cambios después."]],
    usted: [["Combínelo con lo que ya tiene", "Un buen producto se usa de mil maneras."], ["Fíjese el talle o la medida", "Así evita cambios después."]],
  },
  gastronomia: {
    vos: [["Sumá algo dulce", "Siempre hay lugar para el postre."], ["Traé a quien quieras", "Se disfruta más acompañado."]],
    usted: [["Sume algo dulce", "Siempre hay lugar para el postre."], ["Venga acompañado", "Se disfruta más en compañía."]],
  },
  fitness: {
    vos: [["Armá tu rutina", "Elegí días fijos y cumplilos."], ["Medí tu progreso", "Anotá cómo te sentís cada semana."]],
    usted: [["Arme su rutina", "Elija días fijos y cúmplalos."], ["Mida su progreso", "Anote cómo se siente cada semana."]],
  },
  servicios: {
    vos: [["Revisá el trabajo terminado", "Pedí que te lo muestren y te lo expliquen."], ["Guardá la factura", "Es tu respaldo ante cualquier duda."]],
    usted: [["Revise el trabajo terminado", "Pida que se lo muestren y se lo expliquen."], ["Guarde la factura", "Es su respaldo ante cualquier duda."]],
  },
  generico: {
    vos: [["Revisá los detalles", "Conviene mirar todo antes de decidir."], ["Preguntá lo que dudes", "Estamos para ayudarte."]],
    usted: [["Revise los detalles", "Conviene mirar todo antes de decidir."], ["Pregunte lo que dude", "Estamos para ayudarlo."]],
  },
};

const MAS_BAJADAS: Record<TipoNegocio, Record<Trato, string[]>> = {
  profesional: { vos: ["Un repaso simple para empezar.", "Tres ideas para tener a mano."], usted: ["Un repaso simple para empezar.", "Tres ideas para tener a mano."] },
  salud: { vos: ["Pequeños cuidados que hacen la diferencia.", "Para llegar bien a tu próximo turno."], usted: ["Pequeños cuidados que hacen la diferencia.", "Para llegar bien a su próximo turno."] },
  finanzas: { vos: ["Ideas simples para decidir mejor.", "Para entender antes de firmar."], usted: ["Ideas simples para decidir mejor.", "Para entender antes de firmar."] },
  comercio: { vos: ["Para elegir con ganas.", "Lo que mirar antes de llevarte algo."], usted: ["Para elegir con ganas.", "Lo que mirar antes de llevarse algo."] },
  gastronomia: { vos: ["Ideas para disfrutar mejor.", "Para pedir con ganas."], usted: ["Ideas para disfrutar mejor.", "Para pedir con ganas."] },
  fitness: { vos: ["Para entrenar con constancia.", "Un empujón para tu rutina."], usted: ["Para entrenar con constancia.", "Un empujón para su rutina."] },
  servicios: { vos: ["Para contratar con tranquilidad.", "Antes de pedir tu presupuesto."], usted: ["Para contratar con tranquilidad.", "Antes de pedir su presupuesto."] },
  generico: { vos: ["Lo que conviene saber.", "Ideas para tener en cuenta."], usted: ["Lo que conviene saber.", "Ideas para tener en cuenta."] },
};

// Todos los consejos y bajadas del tipo de negocio, en el trato de la marca.
export function consejosDe(rubro: string | undefined, trato?: string): Par[] {
  const t = tipoDeRubro(rubro);
  const v = tratoDe(trato);
  return [...t.consejos[v], ...MAS_CONSEJOS[t.id][v]];
}
export function bajadasDe(rubro: string | undefined, trato?: string): string[] {
  const t = tipoDeRubro(rubro);
  const v = tratoDe(trato);
  return [t.bajada[v], ...MAS_BAJADAS[t.id][v]];
}
