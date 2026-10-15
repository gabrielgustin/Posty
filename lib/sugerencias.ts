import type { Estudio, Trato } from "@/lib/tipos";

// Sugerencias para completar el perfil, según el rubro y lo que la marca ya contó.
// Son ideas de punto de partida: la persona las toca para sumarlas o escribe las suyas.
// Todo se calcula acá, sin llamar a ningún servicio.

type Ideas = { areas: string[]; diferenciales: string[]; palabrasSi: string[]; palabrasNo: string[] };

const GENERAL: Ideas = {
  areas: ["Consultas", "Presupuestos", "Asesoramiento", "Servicio técnico", "Atención personalizada"],
  diferenciales: ["Atención personalizada", "Respuesta rápida", "Años de experiencia", "Trato cercano", "Trabajo prolijo y a tiempo"],
  palabrasSi: ["cerca tuyo", "paso a paso", "a medida", "con cuidado", "sin vueltas"],
  palabrasNo: ["el mejor", "garantizado", "oferta imperdible", "última oportunidad", "100% seguro"],
};

const POR_RUBRO: Record<string, Partial<Ideas>> = {
  "Estudio jurídico": {
    areas: ["Derecho de familia", "Derecho laboral", "Sucesiones", "Derecho civil y comercial", "Contratos", "Alquileres", "Derecho penal", "Derecho previsional"],
    diferenciales: ["Primera consulta orientativa", "Explicamos todo en lenguaje claro", "Seguimiento de cada caso", "Atención presencial y online"],
    palabrasSi: ["consulta", "derechos", "asesoramiento", "trámite", "acompañamiento", "orientación"],
    palabrasNo: ["ganamos seguro", "garantizamos", "el mejor estudio", "cliente satisfecho", "caso ganado"],
  },
  "Salud y bienestar": {
    areas: ["Consultas", "Turnos online", "Prevención", "Tratamientos", "Estudios y controles", "Acompañamiento"],
    diferenciales: ["Atención personalizada", "Turnos con poca espera", "Equipo profesional matriculado", "Seguimiento cercano"],
    palabrasSi: ["bienestar", "cuidado", "prevención", "acompañamiento", "turno", "consulta"],
    palabrasNo: ["cura", "milagro", "sin riesgo", "resultados garantizados", "adelgazá rápido"],
  },
  "Estudio contable": {
    areas: ["Monotributo", "Impuestos", "Liquidación de sueldos", "Balances", "Constitución de sociedades", "Asesoramiento impositivo"],
    diferenciales: ["Explicamos en lenguaje simple", "Seguimiento mensual", "Atención online", "Mantenemos tus papeles al día"],
    palabrasSi: ["al día", "orden", "vencimientos", "tranquilidad", "simple", "claridad"],
    palabrasNo: ["evadir", "pagar menos sin riesgo", "el mejor estudio", "garantizado", "sin impuestos"],
  },
  "Gastronomía": {
    areas: ["Desayunos y meriendas", "Almuerzos", "Cenas", "Delivery", "Take away", "Eventos", "Pastelería"],
    diferenciales: ["Ingredientes frescos", "Elaboración propia", "Productos de la zona", "Ambiente cálido"],
    palabrasSi: ["casero", "recién hecho", "de estación", "para compartir", "rico", "del día"],
    palabrasNo: ["el mejor de la ciudad", "oferta imperdible", "gratis", "barato", "explosión de sabor"],
  },
  "Comercio y tiendas": {
    areas: ["Productos nuevos", "Colecciones", "Envíos", "Promociones", "Atención en el local", "Compra online"],
    diferenciales: ["Envíos a todo el país", "Cambios sin vueltas", "Productos seleccionados", "Atención por WhatsApp"],
    palabrasSi: ["novedades", "stock", "envío", "a medida", "elegí", "llegó"],
    palabrasNo: ["liquidación total", "último día", "imperdible", "regalado", "el más barato"],
  },
  "Belleza y estética": {
    areas: ["Peluquería", "Uñas", "Depilación", "Tratamientos faciales", "Masajes", "Maquillaje"],
    diferenciales: ["Productos profesionales", "Turnos puntuales", "Higiene y cuidado", "Atención personalizada"],
    palabrasSi: ["cuidado", "belleza", "turno", "rutina", "bienestar", "renová"],
    palabrasNo: ["milagroso", "antes y después", "garantizado", "rejuvenece", "para siempre"],
  },
  "Inmobiliaria": {
    areas: ["Venta", "Alquiler", "Tasaciones", "Administración de propiedades", "Emprendimientos", "Asesoramiento"],
    diferenciales: ["Conocemos la zona", "Acompañamiento en cada paso", "Propiedades verificadas", "Respuesta rápida"],
    palabrasSi: ["hogar", "oportunidad", "visita", "zona", "luminoso", "listo para mudarte"],
    palabrasNo: ["oportunidad única", "no te lo pierdas", "el mejor precio", "rentabilidad asegurada", "regalado"],
  },
  "Educación": {
    areas: ["Cursos", "Talleres", "Clases particulares", "Capacitaciones", "Orientación vocacional", "Material de estudio"],
    diferenciales: ["Grupos reducidos", "Docentes con experiencia", "Clases prácticas", "Horarios flexibles"],
    palabrasSi: ["aprender", "paso a paso", "práctica", "acompañamiento", "a tu ritmo", "inscripción"],
    palabrasNo: ["aprobás seguro", "garantizado", "sin esfuerzo", "el mejor curso", "en un día"],
  },
  "Servicios profesionales": {
    areas: ["Consultoría", "Asesoramiento", "Proyectos", "Capacitación", "Acompañamiento", "Soporte"],
    diferenciales: ["Trato directo con el profesional", "Planes a medida", "Seguimiento", "Claridad en los presupuestos"],
    palabrasSi: ["a medida", "acompañamiento", "claridad", "proceso", "resultados", "equipo"],
    palabrasNo: ["el mejor", "garantizado", "sin riesgo", "revolucionario", "único"],
  },
  "Arquitectura y construcción": {
    areas: ["Proyectos", "Dirección de obra", "Refacciones", "Remodelaciones", "Planos y permisos", "Diseño de interiores"],
    diferenciales: ["Seguimiento de obra", "Presupuestos claros", "Cumplimos los plazos", "Materiales de calidad"],
    palabrasSi: ["obra", "proyecto", "espacio", "a medida", "plano", "detalle"],
    palabrasNo: ["obra rápida", "garantizado", "el más barato", "sin sorpresas", "económico"],
  },
  "Diseño y decoración": {
    areas: ["Interiorismo", "Decoración", "Muebles a medida", "Asesoramiento de color", "Proyectos de hogar", "Iluminación"],
    diferenciales: ["Diseño personalizado", "Asesoramiento en casa", "Materiales seleccionados", "Acompañamiento de principio a fin"],
    palabrasSi: ["espacio", "a medida", "ambiente", "detalle", "cálido", "tu estilo"],
    palabrasNo: ["tendencia imperdible", "el mejor diseño", "barato", "garantizado", "único en el mercado"],
  },
  "Fitness y deporte": {
    areas: ["Entrenamiento personalizado", "Clases grupales", "Musculación", "Funcional", "Yoga y pilates", "Planes de alimentación"],
    diferenciales: ["Planes a medida", "Grupos reducidos", "Seguimiento semanal", "Profesores con experiencia"],
    palabrasSi: ["constancia", "hábito", "entrenar", "a tu ritmo", "progreso", "movimiento"],
    palabrasNo: ["resultados garantizados", "bajá 10 kilos", "sin esfuerzo", "milagro", "en una semana"],
  },
  "Odontología": {
    areas: ["Consulta y diagnóstico", "Limpieza", "Ortodoncia", "Estética dental", "Implantes", "Odontopediatría"],
    diferenciales: ["Atención sin apuro", "Tecnología actual", "Turnos puntuales", "Trato cercano"],
    palabrasSi: ["sonrisa", "cuidado", "prevención", "control", "turno", "salud bucal"],
    palabrasNo: ["sin dolor garantizado", "sonrisa perfecta", "milagro", "para siempre", "el mejor dentista"],
  },
  "Psicología y terapias": {
    areas: ["Terapia individual", "Terapia de pareja", "Terapia online", "Orientación familiar", "Acompañamiento", "Talleres"],
    diferenciales: ["Espacio de confianza", "Sesiones online", "Confidencialidad", "Acompañamiento a tu ritmo"],
    palabrasSi: ["espacio", "escucha", "acompañamiento", "proceso", "bienestar", "a tu ritmo"],
    palabrasNo: ["cura", "garantizado", "en pocas sesiones", "sin esfuerzo", "milagro"],
  },
  "Veterinaria y mascotas": {
    areas: ["Consultas", "Vacunación", "Cirugías", "Peluquería canina", "Alimentos y accesorios", "Urgencias"],
    diferenciales: ["Atención con cariño", "Urgencias", "Turnos online", "Seguimiento después de la consulta"],
    palabrasSi: ["mascota", "cuidado", "prevención", "familia", "control", "cariño"],
    palabrasNo: ["garantizado", "sin dolor", "el mejor veterinario", "barato", "milagro"],
  },
  "Tecnología y software": {
    areas: ["Desarrollo a medida", "Sitios web", "Soporte técnico", "Automatización", "Consultoría", "Mantenimiento"],
    diferenciales: ["Soporte cercano", "Entregas por etapas", "Código documentado", "Comunicación clara"],
    palabrasSi: ["a medida", "automatizar", "proceso", "simple", "escalable", "soporte"],
    palabrasNo: ["revolucionario", "el mejor", "sin límites", "garantizado", "mágico"],
  },
  "Marketing y comunicación": {
    areas: ["Redes sociales", "Diseño gráfico", "Publicidad", "Contenido", "Branding", "Estrategia"],
    diferenciales: ["Estrategia a medida", "Reportes claros", "Trato cercano", "Creatividad con objetivos"],
    palabrasSi: ["marca", "estrategia", "contenido", "comunidad", "mensaje", "propósito"],
    palabrasNo: ["viral garantizado", "el mejor", "resultados en días", "fórmula mágica", "sin esfuerzo"],
  },
  "Fotografía y video": {
    areas: ["Retratos", "Eventos", "Producto", "Video institucional", "Edición", "Sesiones de marca"],
    diferenciales: ["Entrega en tiempo y forma", "Edición cuidada", "Sesiones a medida", "Trato cercano"],
    palabrasSi: ["mirada", "momento", "luz", "historia", "detalle", "sesión"],
    palabrasNo: ["el mejor fotógrafo", "perfecto", "garantizado", "económico", "único"],
  },
  "Turismo y hotelería": {
    areas: ["Alojamiento", "Excursiones", "Paquetes", "Escapadas", "Eventos", "Traslados"],
    diferenciales: ["Atención personalizada", "Conocemos la zona", "Ubicación privilegiada", "Reservas sin vueltas"],
    palabrasSi: ["escapada", "descanso", "experiencia", "lugar", "reservá", "paisaje"],
    palabrasNo: ["el mejor destino", "oferta imperdible", "última oportunidad", "barato", "único"],
  },
  "Eventos y celebraciones": {
    areas: ["Casamientos", "Cumpleaños", "Eventos corporativos", "Catering", "Ambientación", "Salón"],
    diferenciales: ["Organización a medida", "Atención a cada detalle", "Equipo propio", "Presupuestos claros"],
    palabrasSi: ["celebrar", "momento", "detalle", "a medida", "tu fecha", "organización"],
    palabrasNo: ["el mejor evento", "perfecto", "barato", "imperdible", "garantizado"],
  },
  "Moda e indumentaria": {
    areas: ["Nueva colección", "Básicos", "Accesorios", "Calzado", "A medida", "Ocasión"],
    diferenciales: ["Diseño propio", "Producción local", "Talles reales", "Cambios fáciles"],
    palabrasSi: ["colección", "estilo", "temporada", "a tu medida", "diseño propio", "llegó"],
    palabrasNo: ["liquidación", "última oportunidad", "regalado", "el más barato", "imperdible"],
  },
  "Automotor": {
    areas: ["Mecánica", "Service", "Chapa y pintura", "Neumáticos", "Venta de autos", "Repuestos"],
    diferenciales: ["Presupuestos antes de empezar", "Repuestos de calidad", "Turnos puntuales", "Trabajo con garantía escrita"],
    palabrasSi: ["service", "control", "seguridad", "al día", "revisión", "turno"],
    palabrasNo: ["el mejor taller", "garantizado", "barato", "sin falla", "oferta imperdible"],
  },
  "Agro y campo": {
    areas: ["Insumos", "Maquinaria", "Asesoramiento técnico", "Producción", "Servicios rurales", "Venta directa"],
    diferenciales: ["Asesoramiento en el campo", "Productos de la zona", "Entrega a domicilio", "Trato directo"],
    palabrasSi: ["campo", "campaña", "producción", "zona", "temporada", "calidad"],
    palabrasNo: ["el mejor rinde", "garantizado", "sin riesgo", "milagroso", "barato"],
  },
  "Industria y producción": {
    areas: ["Producción", "Fabricación a medida", "Mantenimiento", "Control de calidad", "Logística", "Servicios industriales"],
    diferenciales: ["Producción propia", "Cumplimiento de plazos", "Control de calidad", "Atención a medida"],
    palabrasSi: ["producción", "calidad", "proceso", "a medida", "plazo", "equipo"],
    palabrasNo: ["el mejor", "garantizado", "sin fallas", "barato", "único"],
  },
  "Logística y transporte": {
    areas: ["Fletes", "Mudanzas", "Envíos", "Distribución", "Almacenamiento", "Última milla"],
    diferenciales: ["Seguimiento del envío", "Puntualidad", "Cobertura en toda la zona", "Carga asegurada"],
    palabrasSi: ["puntual", "seguimiento", "llega", "a tiempo", "cuidado", "ruta"],
    palabrasNo: ["el más rápido", "garantizado", "barato", "sin demoras", "único"],
  },
  "Seguros y finanzas": {
    areas: ["Seguros de auto", "Seguros de hogar", "Seguros de vida", "Asesoramiento", "Cobertura para comercios", "Siniestros"],
    diferenciales: ["Comparamos opciones", "Acompañamiento en siniestros", "Atención personalizada", "Explicamos las coberturas"],
    palabrasSi: ["cobertura", "tranquilidad", "respaldo", "protección", "asesoramiento", "acompañamiento"],
    palabrasNo: ["rendimiento asegurado", "sin riesgo", "garantizado", "el mejor", "ganancia segura"],
  },
  "Consultoría y negocios": {
    areas: ["Planificación", "Organización de procesos", "Capacitación", "Finanzas del negocio", "Mentoría", "Estrategia comercial"],
    diferenciales: ["Planes a medida", "Seguimiento cercano", "Experiencia en pymes", "Claridad en los objetivos"],
    palabrasSi: ["proceso", "crecimiento", "orden", "estrategia", "a medida", "acompañamiento"],
    palabrasNo: ["duplicá tus ventas", "garantizado", "sin esfuerzo", "fórmula secreta", "el mejor consultor"],
  },
  "ONG y fundaciones": {
    areas: ["Voluntariado", "Donaciones", "Programas", "Talleres", "Eventos solidarios", "Comunidad"],
    diferenciales: ["Trabajo con la comunidad", "Transparencia", "Años de trayectoria", "Equipo voluntario"],
    palabrasSi: ["comunidad", "juntos", "solidaridad", "voluntariado", "impacto", "acompañar"],
    palabrasNo: ["gratis", "único", "el mejor", "garantizado", "urgente"],
  },
  "Arte y cultura": {
    areas: ["Exposiciones", "Talleres", "Espectáculos", "Obras", "Clases", "Eventos culturales"],
    diferenciales: ["Producción propia", "Espacio para la comunidad", "Artistas locales", "Propuesta variada"],
    palabrasSi: ["obra", "mirada", "encuentro", "proceso", "cultura", "experiencia"],
    palabrasNo: ["imperdible", "el mejor", "único", "revolucionario", "gratis"],
  },
  "Hogar y servicios técnicos": {
    areas: ["Plomería", "Electricidad", "Pintura", "Gas", "Reparaciones", "Mantenimiento"],
    diferenciales: ["Presupuesto antes de empezar", "Puntualidad", "Trabajo prolijo", "Atención de urgencias"],
    palabrasSi: ["presupuesto", "arreglo", "prolijo", "a tiempo", "mantenimiento", "visita"],
    palabrasNo: ["el más barato", "garantizado", "sin sorpresas", "el mejor", "urgente"],
  },
};

const unicos = (lista: string[]) => [...new Set(lista.map((s) => s.trim()).filter(Boolean))];
const ideasDe = (rubro: string): Ideas => ({ ...GENERAL, ...(POR_RUBRO[rubro] ?? {}) });

// Palabras con carga propia que aparecen en lo que la marca escribió: sirven de punto de partida para
// "palabras que sí usás". Se descartan las muy cortas y las vacías de significado.
const VACIAS = new Set(
  "para como pero esto esta este estos estas ellos ellas desde hasta entre sobre cada todo toda todos todas nuestro nuestra nuestros nuestras tiene tienen tener hacer hace hacemos trabajo trabajamos servicio servicios cliente clientes porque cuando donde también además mucho muy más menos años año siempre solo sólo pueden puede podés podemos una unos unas los las del con sin por que".split(" "),
);

function palabrasDelContexto(e: Estudio): string[] {
  const texto = [e.descripcion, ...e.areas, ...e.diferenciales, ...e.pilares].join(" ").toLowerCase();
  const cuenta = new Map<string, number>();
  for (const palabra of texto.match(/[a-záéíóúüñ]{5,}/g) ?? []) {
    if (VACIAS.has(palabra)) continue;
    cuenta.set(palabra, (cuenta.get(palabra) ?? 0) + 1);
  }
  return [...cuenta.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([p]) => p);
}

export const areasSugeridas = (rubro: string) => ideasDe(rubro).areas;
export const diferencialesSugeridos = (rubro: string) => ideasDe(rubro).diferenciales;

// "Palabras que sí usás": las propias del rubro y las que la marca ya viene usando en su perfil.
export function palabrasSiSugeridas(e: Estudio) {
  return unicos([...ideasDe(e.rubro).palabrasSi, ...palabrasDelContexto(e)]).slice(0, 12);
}

// "Palabras que no querés ver": las que suelen caer mal en el rubro y, según el tono elegido, las que desentonan.
export function palabrasNoSugeridas(e: Estudio) {
  const v = e.voz;
  const segunTono = [
    ...(v.formalidad >= 4 ? ["che", "genial", "re", "posta"] : []),
    ...(v.formalidad <= 2 ? ["estimado", "cordialmente", "sin otro particular"] : []),
  ];
  return unicos([...ideasDe(e.rubro).palabrasNo, ...segunTono]).slice(0, 12);
}

// Cierres para las publicaciones, en el trato elegido.
const LLAMADOS: Record<Trato, string[]> = {
  vos: [
    "Escribinos por WhatsApp",
    "Más info en nuestra página web",
    "Agendá tu consulta",
    "Más info en el link del perfil",
    "Guardá esta publicación",
    "Mandanos un mensaje directo",
    "Pedí tu presupuesto",
    "Reservá tu turno",
    "Visitá nuestra web",
    "Pasá a conocernos",
    "Compartilo con quien lo necesite",
    "Seguinos para no perderte nada",
    "Contanos tu caso por mensaje",
    "Consultanos sin compromiso",
    "Llamanos y lo vemos juntos",
    "Descubrí más en el link de la bio",
  ],
  usted: [
    "Escríbanos por WhatsApp",
    "Más información en nuestra página web",
    "Agende su consulta",
    "Más información en el enlace del perfil",
    "Guarde esta publicación",
    "Envíenos un mensaje directo",
    "Solicite su presupuesto",
    "Reserve su turno",
    "Visite nuestra web",
    "Venga a conocernos",
    "Compártalo con quien lo necesite",
    "Síganos para no perderse nada",
    "Cuéntenos su caso por mensaje",
    "Consúltenos sin compromiso",
    "Llámenos y lo vemos juntos",
    "Descubra más en el enlace de la biografía",
  ],
  tu: [
    "Escríbenos por WhatsApp",
    "Más información en nuestra página web",
    "Agenda tu consulta",
    "Más información en el enlace del perfil",
    "Guarda esta publicación",
    "Envíanos un mensaje directo",
    "Pide tu presupuesto",
    "Reserva tu turno",
    "Visita nuestra web",
    "Ven a conocernos",
    "Compártelo con quien lo necesite",
    "Síguenos para no perderte nada",
    "Cuéntanos tu caso por mensaje",
    "Consúltanos sin compromiso",
    "Llámanos y lo vemos juntos",
    "Descubre más en el enlace de la biografía",
  ],
};

export const llamadosSugeridos = (trato: Trato) => LLAMADOS[trato];

// Orientaciones para que lo que se escribe en las listas sea claro para el generador.
// Devuelven el motivo si el texto no sirve; null si está bien.
export function revisarEntrada(valor: string): string | null {
  const t = valor.trim();
  if (t.length < 3) return "Escribilo con más detalle: al menos unas letras que se entiendan.";
  if (!/[a-záéíóúüñ]{3,}/i.test(t) || !/[aeiouáéíóú]/i.test(t)) {
    return "No se entiende bien. Escribilo con palabras completas, como lo diría tu cliente.";
  }
  if (/^(.)\1{2,}$/i.test(t.replace(/\s/g, ""))) return "Parece un texto de prueba. Escribí una palabra o frase real.";
  return null;
}

// Primera letra en mayúscula y espacios prolijos, sin tocar el resto (siglas, nombres propios).
export function prolijo(valor: string) {
  const t = valor.trim().replace(/\s+/g, " ");
  return t.charAt(0).toUpperCase() + t.slice(1);
}
