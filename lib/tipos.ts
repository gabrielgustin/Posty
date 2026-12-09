import type { DisenoPieza } from "@/lib/diseno/esquema";
import type { Categoria } from "@/lib/fondos/tipos";

export type Formato = "post" | "carrusel" | "historia" | "reel";
export type Estado = "pendiente" | "aprobada" | "cambios" | "descartada" | "publicada";
export type Plan = "inicial" | "avanzado";
// "prueba": cuenta nueva; el texto anda, pero reels, fondos con IA y fotos inteligentes esperan a que la
// administración la pase a "activa".
export type EstadoCuenta = "prueba" | "activa" | "suspendida";
export type Trato = "vos" | "usted" | "tu";
export type Emojis = "nunca" | "pocos" | "frecuentes";

export type Logo =
  | { tipo: "simbolo"; simbolo: "asterisco" | "monograma" }
  | { tipo: "imagen"; src: string };

// Cómo habla la marca. Todo esto se le pasa al generador de contenido.
export interface Voz {
  trato: Trato;
  // Escalas de 1 a 5.
  formalidad: number; // 1 relajada · 5 formal
  calidez: number; // 1 sobria · 5 cálida
  tecnicismo: number; // 1 simple · 5 técnica
  extension: number; // 1 breve · 5 detallada
  emojis: Emojis;
  palabrasSi: string[];
  palabrasNo: string[];
  frases: string[];
  llamado: string;
  ejemplos: string;
  notas: string;
}

// Cuenta de un cliente. En el código se llama "estudio" porque el primer
// cliente fue un estudio jurídico; sirve para cualquier rubro.
// Cuenta de Instagram que la marca toma como referencia de estilo, temas o formatos.
export interface Referencia {
  usuario: string; // sin @
  nota?: string; // qué le gusta de la cuenta
  ejemplo?: string; // texto de una publicación, pegado por la marca
}

// "diseno": fondos de código (gratis); "fotos": fotos propias de la marca; "liso": color liso de la marca;
// "ia": fondos creados con IA para las publicaciones (plan Imparable).
export type ModoPlacas = "diseno" | "fotos" | "liso" | "ia";
export interface EstiloPlacas {
  modo: ModoPlacas;
  // Solo con "diseno": un estilo concreto. Sin valor, Posty elige según la tipografía de la marca.
  categoria?: Categoria;
  // Modo ahorro de IA: gasta menos al redactar (sin comparar con piezas anteriores ni segunda redacción).
  ahorro?: boolean;
}

export interface Estudio {
  id: string;
  slug: string;
  plan: Plan;
  // Sin valor equivale a "activa". Las cuentas nuevas nacen en "prueba". La baja del dueño la deja en "suspendida".
  estado?: EstadoCuenta;
  // Solo en cuentas del plan Multimarcas: cuántas marcas contrató la persona al suscribirse.
  marcasContratadas?: number;
  // Solo en Multimarcas: contrató el reel mensual opcional (cada marca suma 1 reel por mes).
  reelMensual?: boolean;
  // Solo en Multimarcas: id de la primera cuenta de la agencia. Agrupa las marcas de una misma persona;
  // la primera cuenta no lo tiene (su grupo es su propio id).
  grupo?: string;
  // Día (AAAA-MM-DD) en que la persona pidió la baja de la suscripción desde su perfil; no existe si no la pidió.
  bajaSolicitada?: string;
  // Día (AAAA-MM-DD) en que la persona terminó o salteó el recorrido guiado de bienvenida; no existe si no lo vio.
  recorridoVisto?: string;
  // Pantallas del panel cuya guía la persona ya cerró con «Entendido» (ver GUIAS en lib/recorrido.ts).
  guiasVistas?: string[];
  // Galería de fotos propias de la marca (solo plan Imparable). Hasta MAX_FOTOS.
  fotos?: Foto[];
  // Día (AAAA-MM-DD) hasta el que la cuenta tiene su primer mes gratis; el primer cobro es después.
  pruebaHasta?: string;
  // Marca blanca: id del revendedor (lib/plataforma.ts). Lo fija solo la administración; la persona no lo cambia.
  revendedor?: string;
  nombre: string;
  bajada: string;
  rubro: string;
  descripcion: string;
  usuario: string;
  logo: Logo;
  colores: { primario: string; secundario: string; acento: string; fondo: string };
  // Hasta 6 colores propios más (#rrggbb): Posty los rota como fondos y detalles de algunas piezas nuevas, cuidando el contraste.
  coloresExtra?: string[];
  tipografia: string; // títulos
  tipografiaTexto: string;
  // Tipografías de la empresa subidas por la marca (archivo guardado como dirección de datos). Se eligen con la clave «u:<id>».
  fuentesPropias?: { id: string; nombre: string; datos: string }[];
  // Tipografías de Google Fonts elegidas por nombre (hasta 4). Se eligen con la clave «g:<nombre>».
  tipografiasGoogle?: string[];
  voz: Voz;
  areas: string[];
  diferenciales: string[];
  // Material propio de la marca (opcional): lo que hace único su contenido. La IA lo usa de ancla en cada pieza.
  preguntas?: string[]; // las que le hacen sus clientes
  proceso?: string[]; // cómo trabaja, paso a paso
  errores?: string[]; // errores comunes que ve en su rubro
  datos?: string[]; // datos y números propios y reales
  // Lo que se aceptó al leer el sitio web de la marca: cuándo se leyó y las ideas que dejó (anclas para la propuesta del mes).
  sitio?: { leido: string; ideas: string[] };
  publico: { descripcion: string; zona: string };
  objetivos: string[];
  pilares: string[];
  temasPermitidos: string[];
  temasProhibidos: string[];
  hashtagsFijos: string[];
  // Opcional: las cuentas creadas antes de esta función no lo tienen.
  referencias?: Referencia[];
  // Cómo prefiere la marca sus placas al completar el mes (se recuerda para el mes siguiente).
  // Va dentro del perfil de la cuenta, así que no necesita cambios en la base.
  estiloPlacas?: EstiloPlacas;
  // Preferencias que Posty aprendió de los cambios que la marca pidió (van en el perfil, sin migración).
  // Cuentan desde la primera vez; recién cuando se repiten (veces >= 2) entran en los textos.
  pautas?: Pauta[];
  aclaracion: string;
  contacto: { whatsapp: string; web: string; email: string; direccion: string; horario: string };
}

export interface Pauta {
  texto: string;
  veces: number;
  desde: string; // AAAA-MM-DD
}

export interface Punto {
  titulo: string;
  texto?: string;
  // Rótulo corto sobre el título («PASO 2», «ERROR 1»). Con rótulo, la lámina no lleva el número grande.
  rotulo?: string;
}

export interface Contenido {
  titulo: string;
  // Lo que la IA sugiere para el diseño al armar la pieza: el estilo de fondo que mejor acompaña al tema (una categoría de
  // lib/fondos) y si es una publicación especial que merece una imagen única con IA. Solo se usan al armarla.
  estiloFondo?: string;
  imagenUnica?: boolean;
  // Una palabra del título que se destaca con marcador (la que da el giro). Opcional: sin ella, el título va liso.
  resaltado?: string;
  bajada: string;
  puntos: Punto[];
  cierre: string;
  texto: string;
  hashtags: string[];
  // Foto propia de la marca para la portada de la pieza (plan Imparable): dirección de la imagen.
  // También guarda el fondo creado con IA para esa portada.
  imagen?: string;
  // Reel (plan Imparable): clip animado del fondo, creado con IA. El texto se le superpone al exportar.
  video?: string;
  // Placas ya diseñadas fuera de la app (imágenes subidas, en orden): la pieza se muestra y se descarga tal cual,
  // sin plantilla ni diseño. Sus textos están dentro de la imagen: no se editan desde la app.
  placas?: string[];
  // Historia con encuesta: la imagen lleva la pregunta y deja el espacio libre; el sticker de Instagram lo agrega la
  // persona al publicar (el guion y el texto le dicen cuál y con qué opciones).
  sticker?: { tipo: "encuesta"; opciones: string[] };
  // Video final ya editado (p. ej. un reel con música): se descarga tal cual.
  videoListo?: string;
  // Diseño de la placa (fondo, colores y posición de los textos). Las piezas viejas no lo tienen y se
  // dibujan con el diseño por defecto (lib/diseno/por-defecto.ts).
  diseno?: DisenoPieza;
  // De dónde salió el texto: "ia" si lo redactó el modelo, "respaldo" si cayó al texto de ejemplo; qué
  // versión de las instrucciones se usó y con qué modelo. Se conserva aunque la persona edite a mano.
  meta?: MetaPieza;
}

export interface MetaPieza {
  origen: "ia" | "respaldo";
  instrucciones: string;
  modelo: string;
}

// Una foto que la marca cargó en su galería (plan Imparable) para humanizar sus piezas.
export interface Foto {
  id: string;
  src: string;
  // Qué se ve en la foto, escrito por la IA al subirla. Sirve para elegir la que va con cada tema.
  descripcion?: string;
}

export const MAX_FOTOS = 12;

export interface Pieza {
  id: string;
  estudioId: string;
  formato: Formato;
  area: string;
  tema: string;
  fecha: string; // AAAA-MM-DD
  hora: string; // HH:mm
  estado: Estado;
  comentario?: string;
  version: number;
  actualizada: string;
  contenido: Contenido;
}

export type Accion =
  | "generada"
  | "planificada"
  | "editada"
  | "aprobada"
  | "cambios"
  | "descartada"
  | "publicada"
  | "descargada"
  | "reprogramada";

export interface Evento {
  id: string;
  estudioId: string;
  piezaId: string;
  tema: string;
  formato: Formato;
  accion: Accion;
  detalle?: string;
  fecha: string;
}

export const FORMATOS: Record<Formato, string> = {
  post: "Post",
  carrusel: "Carrusel",
  historia: "Historia",
  reel: "Reel",
};

export const ESTADOS: Record<Estado, string> = {
  pendiente: "Pendiente",
  cambios: "Con cambios",
  aprobada: "Aprobada",
  publicada: "Publicada",
  descartada: "Descartada",
};

export const esPublicacion = (formato: Formato) => formato === "post" || formato === "carrusel";
export const porRevisar = (pieza: Pieza) => pieza.estado === "pendiente" || pieza.estado === "cambios";

export const PLANES: Record<
  Plan,
  { nombre: string; publicaciones: number; historias: number; reels: number; resumen: string; fotosPropias: boolean }
> = {
  inicial: {
    nombre: "Constante",
    publicaciones: 2,
    historias: 2,
    reels: 0,
    resumen: "2 publicaciones y 2 historias por semana",
    fotosPropias: false,
  },
  avanzado: {
    nombre: "Imparable",
    publicaciones: 2,
    historias: 3,
    reels: 1,
    resumen: "2 publicaciones y 3 historias por semana, más 1 reel al mes",
    fotosPropias: true,
  },
};

export const RUBROS = [
  "Estudio jurídico",
  "Salud y bienestar",
  "Odontología",
  "Psicología y terapias",
  "Veterinaria y mascotas",
  "Estudio contable",
  "Seguros y finanzas",
  "Consultoría y negocios",
  "Gastronomía",
  "Comercio y tiendas",
  "Moda e indumentaria",
  "Belleza y estética",
  "Fitness y deporte",
  "Inmobiliaria",
  "Arquitectura y construcción",
  "Diseño y decoración",
  "Hogar y servicios técnicos",
  "Automotor",
  "Educación",
  "Tecnología y software",
  "Marketing y comunicación",
  "Fotografía y video",
  "Turismo y hotelería",
  "Eventos y celebraciones",
  "Arte y cultura",
  "ONG y fundaciones",
  "Agro y campo",
  "Industria y producción",
  "Logística y transporte",
  "Servicios profesionales",
  "Otro",
];
