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
}
