import type { ContextoMes } from "@/lib/contexto-mes";
import type { Recuerdo } from "@/lib/memoria";
import type { Contenido, Estudio, Formato, MetaPieza } from "@/lib/tipos";
import type { Uso } from "./openrouter";

// Perfil de la marca que recibe el generador (sin el logo, que no aporta al texto).
export type Perfil = Omit<Estudio, "logo" | "colores" | "tipografia" | "tipografiaTexto" | "estiloPlacas" | "fuentesPropias">;

export function perfilDe(estudio: Estudio): Perfil {
  const perfil: Partial<Estudio> = { ...estudio };
  delete perfil.logo;
  delete perfil.colores;
  delete perfil.tipografia;
  delete perfil.tipografiaTexto;
  delete perfil.estiloPlacas;
  delete perfil.fuentesPropias;
  return perfil as Perfil;
}

export interface Solicitud {
  estudio: Perfil;
  tema: string;
  formato: Formato;
  area: string;
  // Pedido de cambios y la versión que se quiere mejorar.
  comentario?: string;
  anterior?: Contenido;
  // Lo que la marca ya generó, para no repetirlo.
  memoria?: Recuerdo[];
  // Lo que la marca contó antes de armar el mes (novedades, qué destacar, fechas).
  contextoMes?: ContextoMes;
  // Mes que se está armando (AAAA-MM): separa lo ya escrito en este mes de las piezas anteriores.
  mes?: string;
  // Enfoque acordado en la propuesta del mes: qué va a contar la pieza y desde qué ángulo.
  enfoque?: string;
  // Modo ahorro de IA: no compara con piezas anteriores, redacta una sola vez y manda menos memoria.
  // El chequeo de cumplimiento del rubro se hace siempre.
  ahorro?: boolean;
}

// "claude": escrito por la IA. "ejemplo": texto prearmado para ese tema.
// "generico": plantilla general, porque no hay texto prearmado para el tema.
export type Origen = "claude" | "ejemplo" | "generico";

export interface Resultado {
  contenido: Contenido;
  origen: Origen;
  // Procedencia de la pieza (se guarda dentro de su contenido).
  meta?: MetaPieza;
  aviso?: string;
  // Lo que gastó la llamada (costo real y tokens). Solo lo usa el servidor para registrar el uso; no sale al navegador.
  uso?: Uso;
}

// Borrador que se va armando en la conversación con el asistente.
export interface Borrador {
  tema: string;
  formato: Formato;
  area: string;
  contenido: Contenido;
}

export interface Mensaje {
  rol: "usuario" | "asistente";
  texto: string;
  // Imágenes que la persona adjuntó para guiar la pieza (plan Imparable): data URL JPEG.
  imagenes?: string[];
}

export const MAX_IMAGENES_GUIA = 3;
export const MAX_BYTES_IMAGEN_GUIA = 600_000;
export const PREFIJO_IMAGEN_GUIA = "data:image/jpeg;base64,";

export interface Charla {
  estudio: Perfil;
  mensajes: Mensaje[];
  borrador: Borrador | null;
  memoria: Recuerdo[];
}

export interface Respuesta {
  texto: string;
  borrador: Borrador | null;
  sugerencias: string[];
  origen: Origen;
  // Lo que gastó el turno (solo para el registro del servidor; no sale al navegador).
  uso?: Uso;
}

export const MAX_PUNTOS: Record<Formato, number> = { post: 4, carrusel: 5, historia: 3, reel: 3 };
