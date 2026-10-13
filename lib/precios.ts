// Precios del plan Community Manager según la cantidad de marcas. Un solo lugar para que la
// landing, la inscripción y la consola muestren siempre lo mismo.
export const MARCAS_MINIMAS = 3;
export const MARCAS_MAXIMAS = 15;

// 3 marcas $ 60.000 · 4 marcas $ 70.000 · 5 marcas $ 80.000 · desde la 6ª, $ 15.000 por marca.
const ESCALON: Record<number, number> = { 3: 60_000, 4: 70_000, 5: 80_000 };
const POR_MARCA_EXTRA = 15_000;

export function precioCm(marcas: number) {
  const n = Math.min(Math.max(Math.round(marcas), MARCAS_MINIMAS), MARCAS_MAXIMAS);
  return n <= 5 ? ESCALON[n] : ESCALON[5] + (n - 5) * POR_MARCA_EXTRA;
}

export const formatoPesos = (monto: number) =>
  `$ ${new Intl.NumberFormat("es-AR", { maximumFractionDigits: 0 }).format(monto)}`;
