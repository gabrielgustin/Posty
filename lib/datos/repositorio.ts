import type { Estudio, Evento, Pieza } from "@/lib/tipos";

// Contrato de la capa de datos. Las pantallas solo conocen esta interfaz:
// para pasar a Neon o Supabase alcanza con escribir otra implementación
// y cambiar la que se exporta en ./index.ts.
export interface Repositorio {
  listarEstudios(): Promise<Estudio[]>;
  guardarEstudio(estudio: Estudio): Promise<void>;
  listarPiezas(): Promise<Pieza[]>;
  guardarPieza(pieza: Pieza): Promise<void>;
  // Saca la pieza del todo (distinto de descartarla, que la deja marcada).
  eliminarPieza(id: string): Promise<void>;
  listarHistorial(): Promise<Evento[]>;
  registrarEvento(evento: Evento): Promise<void>;
  // Borra la cuenta y todo lo que depende de ella: sus piezas y su historial.
  eliminarEstudio(id: string): Promise<void>;
  restaurar(): Promise<void>;
  // Suma una marca al plan Multimarcas de `origenId`. La base copia plan, marcas contratadas y reel de la
  // cuenta de origen y controla el cupo. Devuelve la dirección de la marca nueva.
  agregarMarca(origenId: string, marca: Estudio): Promise<string>;
  // Anota que la persona entró a la cuenta (la base lo limita a una vez por hora y solo cuenta si es
  // miembro). Nunca lanza: si la base todavía no tiene la función, no pasa nada.
  marcarActividad(cuentaId: string): Promise<void>;
}
