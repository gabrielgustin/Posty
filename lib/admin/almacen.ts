import type { Plan } from "@/lib/tipos";

// Lo que el dueño anota sobre sus clientes y sobre su propia cuenta de resultados.
// Vive aparte de los datos de las cuentas (Repositorio) para no mezclar lo que es del cliente
// con lo que es de la empresa. Hoy se guarda en este navegador; con servidor pasa a una tabla.
const CLAVE = "posty:v1:admin";

export interface Ajustes {
  // Lo que cobra cada plan por mes, en pesos. null = todavía no cargado.
  precios: Record<Plan, number | null>;
  // Pesos por dólar: la IA se paga en dólares y el cobro es en pesos.
  cotizacion: number | null;
  // Porcentaje del cobro que se lleva la pasarela de pago.
  comision: number;
  // Margen mínimo (en %) para considerar rentable a un cliente.
  margenMinimo: number;
}

export type EstadoCuenta = "activa" | "suspendida";

export interface Movimiento {
  fecha: string;
  texto: string;
}

export interface Ficha {
  estado: EstadoCuenta;
  nota: string;
  movimientos: Movimiento[];
}

export interface DatosAdmin {
  ajustes: Ajustes;
  fichas: Record<string, Ficha>;
}

export const AJUSTES_INICIALES: Ajustes = {
  precios: { inicial: null, avanzado: null },
  cotizacion: null,
  comision: 0,
  margenMinimo: 60,
};

export const FICHA_VACIA: Ficha = { estado: "activa", nota: "", movimientos: [] };

export function leerAdmin(): DatosAdmin {
  try {
    const crudo = localStorage.getItem(CLAVE);
    if (crudo) {
      const guardado = JSON.parse(crudo) as Partial<DatosAdmin>;
      return {
        ajustes: {
          ...AJUSTES_INICIALES,
          ...guardado.ajustes,
          precios: { ...AJUSTES_INICIALES.precios, ...guardado.ajustes?.precios },
        },
        fichas: guardado.fichas ?? {},
      };
    }
  } catch {
    // Almacenamiento bloqueado o dañado: se arranca de cero.
  }
  return { ajustes: AJUSTES_INICIALES, fichas: {} };
}

export function guardarAdmin(datos: DatosAdmin) {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(datos));
  } catch {
    // Sin almacenamiento los cambios duran lo que dura la pestaña.
  }
}
