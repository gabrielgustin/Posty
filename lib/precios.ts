// Precios del plan Multimarcas según la cantidad de marcas. Un solo lugar para que la
// landing, la inscripción y la consola muestren siempre lo mismo.
// Días del primer mes gratis, antes del primer cobro.
export const DIAS_DE_PRUEBA = 30;

// Precio mensual de los planes individuales (Constante e Imparable). La consola /admin puede pisarlos (ajustes.precios).
export const PRECIO_PLAN = { inicial: 30_000, avanzado: 45_000 } as const;

// Plan Multimarcas: cada marca incluye 2 publicaciones y 3 historias por semana; el reel mensual es opcional.
export const PRECIO_REEL_POR_MARCA = 7_500;

export const MARCAS_MINIMAS = 3;
export const MARCAS_MAXIMAS = 10;

// De 3 a 6 marcas, $ 25.000 por marca (3 → $ 75.000 … 6 → $ 150.000). De la 7ª en adelante,
// $ 20.000 más por cada una. Tope: 10 marcas.
export const PRECIO_POR_MARCA = 25_000;
export const MARCAS_BASE = 6;
export const POR_MARCA_EXTRA = 20_000;

// `porMarca` y `extra` salen de los ajustes del dueño (consola /admin); por defecto, la tabla pública.
// Con `conReel` suma el reel mensual opcional de cada marca.
export function precioCm(marcas: number, porMarca = PRECIO_POR_MARCA, extra = POR_MARCA_EXTRA, conReel = false) {
  const n = Math.min(Math.max(Math.round(marcas), MARCAS_MINIMAS), MARCAS_MAXIMAS);
  const base = n <= MARCAS_BASE ? n * porMarca : MARCAS_BASE * porMarca + (n - MARCAS_BASE) * extra;
  return base + (conReel ? n * PRECIO_REEL_POR_MARCA : 0);
}

// Espacio sin corte entre el signo y el monto: que "$" no quede solo al final de una línea.
export const formatoPesos = (monto: number) =>
  `$\u00a0${new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 }).format(monto)}`;
