import { Icono } from "@/components/ui";
import { BotonInicio, clasesBoton } from "./base";
import { ALBA, LUMBRE, NOGAL, NOMBRE } from "./contenido";
import { Historia, PublicacionFeed, Reel } from "./piezas";

const CLAVES = [
  "Nunca te pedimos tu contraseña de Instagram",
  "Nada sale sin tu aprobación",
  "Para cualquier rubro",
];

export function Portada() {
  return (
    <section id="inicio" className="overflow-hidden">
      <div className="mx-auto grid max-w-6xl items-center gap-14 px-5 pb-10 pt-14 md:px-8 md:pb-28 md:pt-20 lg:grid-cols-[1.05fr_1fr]">
        <div>
          <p className="entrada inline-flex rounded-full bg-[var(--sol)] px-3.5 py-1.5 text-[13px] font-semibold text-tinta">
            Primer mes gratis · Sin permanencia
          </p>
          <h1 className="entrada mt-6 text-balance text-[38px] leading-[1.08] tracking-tight md:text-[56px]">
            Tu contenido de Instagram, <span className="text-[var(--coral)]">sin vueltas.</span>
          </h1>
          <p className="entrada mt-6 max-w-xl text-lg leading-relaxed text-suave" style={{ "--retraso": "140ms" } as React.CSSProperties}>
            {NOMBRE} planifica el mes y arma cada publicación, historia y reel con tu logo, tus colores y tu forma de
            hablar. Vos revisás, aprobás y publicás, sin pagarle a un community manager todos los meses.
          </p>
          <div className="entrada mt-8 flex flex-wrap gap-3" style={{ "--retraso": "220ms" } as React.CSSProperties}>
            <BotonInicio>
              Probar 1 mes gratis
              <Icono nombre="flecha" className="size-4" />
            </BotonInicio>
            <a href="#planes" className={clasesBoton("secundario")}>
              Ver planes
            </a>
          </div>
          <ul
            className="entrada mt-8 flex flex-col gap-2.5 text-[15px] font-medium text-tinta sm:flex-row sm:flex-wrap sm:gap-x-6"
            style={{ "--retraso": "300ms" } as React.CSSProperties}
          >
            {CLAVES.map((clave) => (
              <li key={clave} className="flex items-center gap-2.5">
                <span className="grid size-5 shrink-0 place-items-center rounded-full bg-[var(--sol)] text-tinta">
                  <Icono nombre="check" className="size-3.5" />
                </span>
                {clave}
              </li>
            ))}
          </ul>
        </div>

        {/* Abanico de tres piezas de tres marcas de ejemplo, del mismo ancho y alto (marco 9:16):
            una publicación del feed, un reel y una historia. Las de los costados van inclinadas hacia
            afuera y más abajo; el reel queda al frente. En el celular el bloque usa todo el ancho. */}
        <div
          id="piezas-portada"
          className="entrada -mx-5 flex w-[calc(100%+2.5rem)] items-start justify-center py-[4cqw] [container-type:inline-size] sm:mx-auto sm:w-full sm:max-w-[540px]"
          style={{ "--retraso": "180ms" } as React.CSSProperties}
          aria-hidden
        >
          <div className="mt-[7cqw] -rotate-6" style={{ width: "31.5cqw" }}>
            <PublicacionFeed marca={ALBA.marca} pieza={ALBA.post} />
          </div>
          <div className="relative z-10 -ml-[2.5cqw]" style={{ width: "31.5cqw" }}>
            <Reel marca={LUMBRE.marca} pieza={LUMBRE.reel} />
          </div>
          <div className="mt-[9cqw] -ml-[2.5cqw] rotate-6" style={{ width: "31.5cqw" }}>
            <Historia marca={NOGAL.marca} pieza={NOGAL.historia} />
          </div>
        </div>
      </div>
    </section>
  );
}
