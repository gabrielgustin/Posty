export type Formato = "post" | "carrusel" | "historia" | "reel";
export type Estado = "pendiente" | "aprobada" | "cambios" | "descartada";
export type Tipografia = "montserrat" | "lora" | "neutra";
export type EstiloTono = "cercano" | "formal" | "didactico";

export type Logo =
  | { tipo: "simbolo"; simbolo: "asterisco" | "monograma" }
  | { tipo: "imagen"; src: string };

export interface Estudio {
  id: string;
  slug: string;
  nombre: string;
  bajada: string;
  usuario: string;
  logo: Logo;
  colores: { primario: string; acento: string; fondo: string };
  tipografia: Tipografia;
  tono: { estilo: EstiloTono; notas: string };
  areas: string[];
  temasPermitidos: string[];
  temasProhibidos: string[];
}

export interface Punto {
  titulo: string;
  texto?: string;
}

export interface Contenido {
  titulo: string;
  bajada: string;
  puntos: Punto[];
  cierre: string;
  texto: string;
  hashtags: string[];
}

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
  // El tema cambió y el contenido todavía corresponde al tema anterior.
  requiereRegenerar?: boolean;
}

export type Accion = "generada" | "aprobada" | "cambios" | "descartada" | "reprogramada" | "tema";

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
  aprobada: "Aprobada",
  cambios: "Con cambios",
  descartada: "Descartada",
};
