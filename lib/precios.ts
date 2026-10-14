// Precios del plan Community Manager según la cantidad de marcas. Un solo lugar para que la
// landing, la inscripción y la consola muestren siempre lo mismo.
// Días del primer mes gratis, antes del primer cobro.
export const DIAS_DE_PRUEBA = 30;

export const MARCAS_MINIMAS = 3;
export const MARCAS_MAXIMAS = 10;

// De 3 a 6 marcas, $ 25.000 por marca (3 → $ 75.000 … 6 → $ 150.000). De la 7ª en adelante,
// $ 20.000 más por cada una. Tope: 10 marcas.
export const PRECIO_POR_MARCA = 25_000;
export const MARCAS_BASE = 6;
export const POR_MARCA_EXTRA = 20_000;

// `porMarca` y `extra` salen de los ajustes del dueño (consola /admin); por defecto, la tabla pública.
export function precioCm(marcas: number, porMarca = PRECIO_POR_MARCA, extra = POR_MARCA_EXTRA) {
  const n = Math.min(Math.max(Math.round(marcas), MARCAS_MINIMAS), MARCAS_MAXIMAS);
  return n <= MARCAS_BASE ? n * porMarca : MARCAS_BASE * porMarca + (n - MARCAS_BASE) * extra;
}

// Espacio sin corte entre el signo y el monto: que "$" no quede solo al final de una línea.
export const formatoPesos = (monto: number) =>
  `$\u00a0${new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 }).format(monto)}`;
