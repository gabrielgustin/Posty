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

export interface Movimiento {
  fecha: string;
  texto: string;
}

// Un cobro de la suscripción. Hoy los de /alta son simulados (no pasó plata de verdad).
export interface Cobro {
  fecha: string; // AAAA-MM-DD
  monto: number | null;
  referencia: string;
  estado: "pagado" | "vencido";
}

export interface Ficha {
  // Día en que se dio de alta la suscripción (lo registra /alta; las cuentas de ejemplo no lo tienen).
  desde?: string;
  cobros: Cobro[];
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

export const FICHA_VACIA: Ficha = { cobros: [], nota: "", movimientos: [] };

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

// Lo llama /alta al crear una cuenta: anota el día de alta y el primer cobro.
export function registrarAlta(slug: string, cobro: { referencia: string; monto: number | null }) {
  const datos = leerAdmin();
  const fecha = new Date().toISOString().slice(0, 10);
  const previa = datos.fichas[slug] ?? FICHA_VACIA;
  guardarAdmin({
    ...datos,
    fichas: {
      ...datos.fichas,
      [slug]: {
        ...previa,
        desde: fecha,
        cobros: [{ fecha, monto: cobro.monto, referencia: cobro.referencia, estado: "pagado" }, ...previa.cobros],
        movimientos: [{ fecha, texto: "Alta de la suscripción" }, ...previa.movimientos],
      },
    },
  });
}

export function guardarAdmin(datos: DatosAdmin) {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(datos));
  } catch {
    // Sin almacenamiento los cambios duran lo que dura la pestaña.
  }
}
