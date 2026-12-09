import { Icono } from "@/components/ui";
import { BotonInicio } from "./base";
import { CONDICIONES } from "./contenido";
import { Revelar } from "./efectos";

const PROMESAS = [
  {
    titulo: "Nunca te pedimos tu contraseña de Instagram",
    texto: "Posty no se conecta a tu cuenta: te entrega cada pieza lista y la subís vos.",
  },
  {
    titulo: "Sin permanencia y con baja inmediata",
    texto: "Pedís la baja desde Ajustes, al instante y sin llamadas. No se te vuelve a cobrar.",
  },
  {
    titulo: "Débito automático con Mercado Pago",
    texto: "Una cuota mensual, sin extras. La suscripción se realiza mediante Mercado Pago, por lo que es 100% segura.",
  },
];

// Bloque tinta: el mes gratis (nuestra mayor razón para probar) y las tres dudas que más frenan.
export function Garantias() {
  return (
    <section id="garantias" className="scroll-mt-28 mx-auto max-w-6xl px-5 py-14 md:px-8 md:py-20">
      <Revelar className="relative overflow-hidden rounded-[32px] bg-tinta px-6 py-12 text-fondo md:px-14 md:py-16">
        <span aria-hidden className="absolute -right-16 -top-16 size-56 rounded-full bg-[var(--sol)] opacity-90 md:size-72" />
        <div className="relative grid items-center gap-10 lg:grid-cols-[1.2fr_1fr]">
          <div>
            <p className="inline-flex rounded-full bg-[var(--sol)] px-3.5 py-1.5 text-[13px] font-bold text-tinta">
              Para que pruebes sin riesgo
            </p>
            <h2 className="mt-5 text-balance text-[34px] leading-[1.05] tracking-[-0.02em] md:text-[52px]">
              Tu primer mes es <span className="text-[var(--sol)]">gratis.</span>
            </h2>
            <p className="mt-4 max-w-xl text-[17px] leading-relaxed text-[#dfe5e3]">{CONDICIONES.mesGratis}</p>
            <BotonInicio estilo="coral" className="mt-7">
              Probar 1 mes gratis
              <Icono nombre="flecha" className="size-4" />
            </BotonInicio>
          </div>

          <ul className="flex flex-col gap-3">
            {PROMESAS.map(({ titulo, texto }) => (
              <li key={titulo} className="flex items-start gap-3 rounded-2xl bg-fondo p-4 text-tinta">
                <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-[var(--sol)] text-tinta">
                  <Icono nombre="check" className="size-4" />
                </span>
                <span>
                  <span className="block font-semibold">{titulo}</span>
                  <span className="mt-0.5 block text-[14px] leading-relaxed text-suave">{texto}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </Revelar>
    </section>
  );
}
