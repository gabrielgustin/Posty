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
    texto: "Pedís la baja desde tu perfil, al instante y sin llamadas. No se te vuelve a cobrar.",
  },
  {
    titulo: "Débito automático con Mercado Pago",
    texto: "Una cuota mensual, sin extras. La suscripción se realiza mediante Mercado Pago, por lo que es 100% segura.",
  },
];

// Banda de confianza: el mes gratis (nuestra mayor razón para probar) y las tres dudas que más frenan.
export function Garantias() {
  return (
    <section id="garantias" className="mx-auto max-w-6xl px-5 py-14 md:px-8 md:py-20">
      <Revelar className="rounded-3xl bg-[var(--sol)] px-6 py-10 text-tinta md:px-12 md:py-14">
        <div className="grid items-center gap-8 lg:grid-cols-[1.2fr_1fr]">
          <div>
            <p className="inline-flex rounded-full bg-[var(--coral)] px-3.5 py-1.5 text-[13px] font-bold text-tinta">
              Para que pruebes sin riesgo
            </p>
            <h2 className="mt-5 text-balance text-3xl tracking-tight md:text-5xl md:leading-[1.08]">
              Tu primer mes es gratis.
            </h2>
            <p className="mt-4 max-w-xl text-[17px] leading-relaxed">{CONDICIONES.mesGratis}</p>
          </div>

          <div>
            <ul className="flex flex-col gap-3">
              {PROMESAS.map(({ titulo, texto }) => (
                <li key={titulo} className="flex items-start gap-3 rounded-2xl bg-fondo/80 p-4">
                  <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-tinta text-fondo">
                    <Icono nombre="check" className="size-4" />
                  </span>
                  <span>
                    <span className="block font-semibold">{titulo}</span>
                    <span className="mt-0.5 block text-[14px] leading-relaxed">{texto}</span>
                  </span>
                </li>
              ))}
            </ul>
            <BotonInicio variante="oscuro" className="mt-6">
              Probar 1 mes gratis
              <Icono nombre="flecha" className="size-4" />
            </BotonInicio>
          </div>
        </div>
      </Revelar>
    </section>
  );
}
