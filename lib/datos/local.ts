import estudiosSemilla from "@/data/estudios.json";
import piezasSemilla from "@/data/piezas.json";
import historialSemilla from "@/data/historial.json";
import type { Estudio, Evento, Pieza } from "@/lib/tipos";
import type { Repositorio } from "./repositorio";

// Implementación de demo: parte de los JSON de /data y guarda los cambios
// en el navegador. No necesita servidor ni servicios externos.
const PREFIJO = "foja:v1:";

function leer<T>(clave: string, semilla: T): T {
  try {
    const crudo = localStorage.getItem(PREFIJO + clave);
    if (crudo) return JSON.parse(crudo) as T;
  } catch {
    // Almacenamiento bloqueado o dañado: seguimos con los datos de ejemplo.
  }
  return structuredClone(semilla);
}

function escribir(clave: string, valor: unknown) {
  try {
    localStorage.setItem(PREFIJO + clave, JSON.stringify(valor));
  } catch {
    // Sin almacenamiento los cambios duran lo que dura la pestaña.
  }
}

function reemplazar<T extends { id: string }>(lista: T[], item: T): T[] {
  return lista.some((x) => x.id === item.id)
    ? lista.map((x) => (x.id === item.id ? item : x))
    : [...lista, item];
}

export const repositorioLocal: Repositorio = {
  async listarEstudios() {
    return leer("estudios", estudiosSemilla as Estudio[]);
  },
  async guardarEstudio(estudio) {
    escribir("estudios", reemplazar(await this.listarEstudios(), estudio));
  },
  async listarPiezas() {
    return leer("piezas", piezasSemilla as Pieza[]);
  },
  async guardarPieza(pieza) {
    escribir("piezas", reemplazar(await this.listarPiezas(), pieza));
  },
  async listarHistorial() {
    return leer("historial", historialSemilla as Evento[]);
  },
  async registrarEvento(evento) {
    escribir("historial", [...(await this.listarHistorial()), evento]);
  },
  async restaurar() {
    for (const clave of ["estudios", "piezas", "historial"]) {
      try {
        localStorage.removeItem(PREFIJO + clave);
      } catch {}
    }
  },
};
