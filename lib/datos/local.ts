import estudiosSemilla from "@/data/estudios.json";
import piezasSemilla from "@/data/piezas.json";
import historialSemilla from "@/data/historial.json";
import type { Estudio, Evento, Pieza } from "@/lib/tipos";
import type { Repositorio } from "./repositorio";

// Implementación de demo: parte de los JSON de /data y guarda los cambios
// en el navegador. No necesita servidor ni servicios externos.
const PREFIJO = "posty:v1:";

// Los datos de ejemplo están fechados alrededor de este día. Al cargarlos se
// corren para que ese día sea hoy: así la demo siempre muestra un mes en curso.
const REFERENCIA = "2026-10-12";
const DIA = 86_400_000;

function corrimiento() {
  const hoy = new Date();
  const hoyUTC = Date.UTC(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
  return Math.round((hoyUTC - Date.parse(REFERENCIA + "T00:00:00Z")) / DIA);
}

function correrFecha(fecha: string, dias: number) {
  return new Date(Date.parse(fecha + "T00:00:00Z") + dias * DIA).toISOString().slice(0, 10);
}

function correrMomento(momento: string, dias: number) {
  return new Date(Date.parse(momento) + dias * DIA).toISOString();
}

function piezasDeEjemplo(): Pieza[] {
  const dias = corrimiento();
  return (piezasSemilla as Pieza[]).map((p) => ({
    ...p,
    fecha: correrFecha(p.fecha, dias),
    actualizada: correrMomento(p.actualizada, dias),
  }));
}

function historialDeEjemplo(): Evento[] {
  const dias = corrimiento();
  return (historialSemilla as Evento[]).map((e) => ({ ...e, fecha: correrMomento(e.fecha, dias) }));
}

function leer<T>(clave: string, semilla: () => T): T {
  try {
    const crudo = localStorage.getItem(PREFIJO + clave);
    if (crudo) return JSON.parse(crudo) as T;
  } catch {
    // Almacenamiento bloqueado o dañado: seguimos con los datos de ejemplo.
  }
  // La primera vez se guardan los ejemplos, para que las fechas no se muevan después.
  const inicial = semilla();
  escribir(clave, inicial);
  return inicial;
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

const estudios = () => leer("estudios", () => structuredClone(estudiosSemilla) as Estudio[]);
const piezas = () => leer("piezas", piezasDeEjemplo);
const historial = () => leer("historial", historialDeEjemplo);

// Cada guardado lee y escribe en el mismo paso, para que dos guardados
// seguidos no se pisen entre sí.
export const repositorioLocal: Repositorio = {
  async listarEstudios() {
    return estudios();
  },
  async guardarEstudio(estudio) {
    escribir("estudios", reemplazar(estudios(), estudio));
  },
  async listarPiezas() {
    return piezas();
  },
  async guardarPieza(pieza) {
    escribir("piezas", reemplazar(piezas(), pieza));
  },
  async eliminarPieza(id) {
    escribir("piezas", piezas().filter((p) => p.id !== id));
  },
  async listarHistorial() {
    return historial();
  },
  async registrarEvento(evento) {
    escribir("historial", [...historial(), evento]);
  },
  async eliminarEstudio(id) {
    escribir("estudios", estudios().filter((e) => e.id !== id));
    escribir("piezas", piezas().filter((p) => p.estudioId !== id));
    escribir("historial", historial().filter((h) => h.estudioId !== id));
  },
  async agregarMarca(origenId, marca) {
    // Misma regla que la base real, para que la demo se comporte igual.
    const lista = estudios();
    const origen = lista.find((e) => e.id === origenId);
    if (!origen?.marcasContratadas) throw new Error("Tu plan no incluye varias marcas");
    const grupo = origen.grupo ?? origen.id;
    const usadas = lista.filter((e) => e.marcasContratadas && (e.id === grupo || e.grupo === grupo)).length;
    if (usadas >= origen.marcasContratadas)
      throw new Error(`Tu plan incluye ${origen.marcasContratadas} marcas y ya usás todas. Escribinos para sumar más.`);
    if (lista.some((e) => e.slug === marca.slug)) throw new Error("Esa dirección ya está en uso");
    const nueva: Estudio = {
      ...marca,
      plan: origen.plan,
      estado: "activa",
      marcasContratadas: origen.marcasContratadas,
      reelMensual: origen.reelMensual,
      pruebaHasta: origen.pruebaHasta,
      grupo,
    };
    escribir("estudios", [...lista, nueva]);
    return nueva.slug;
  },
  async marcarActividad() {
    // En la demostración no se registra nada.
  },
  async restaurar() {
    for (const clave of ["estudios", "piezas", "historial"]) {
      try {
        localStorage.removeItem(PREFIJO + clave);
      } catch {}
    }
  },
};
