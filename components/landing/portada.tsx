import { Icono } from "@/components/ui";
import { BotonInicio, clasesBoton } from "./base";
import { ALBA, LUMBRE, NOGAL, NOMBRE } from "./contenido";
import { Historia, Publicacion, Reel } from "./piezas";

const CLAVES = ["Para cualquier rubro", "Nada sale sin tu aprobación", "Dos planes, cuota mensual"];

export function Portada() {
  return (
    <section id="inicio" className="overflow-hidden">
      <div className="mx-auto grid max-w-6xl items-center gap-14 px-5 pb-20 pt-14 md:px-8 md:pb-28 md:pt-20 lg:grid-cols-[1.05fr_1fr]">
        <div>
          <p className="inline-flex rounded-full border border-linea bg-panel px-3.5 py-1.5 text-[13px] font-medium text-suave">
            Suscripción mensual para emprendimientos
          </p>
          <h1 className="mt-6 text-balance text-[40px] font-semibold leading-[1.05] tracking-tight md:text-6xl">
            El contenido de tu marca para redes, listo cada mes.
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-suave">
            {NOMBRE} planifica el mes y arma cada publicación, historia y reel con tu logo, tus colores y tu forma de
            hablar. Vos revisás, aprobás y publicás, sin contratar un community manager.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <BotonInicio>
              Quiero empezar
              <Icono nombre="flecha" className="size-4" />
            </BotonInicio>
            <a href="#planes" className={clasesBoton("secundario")}>
              Ver planes
            </a>
          </div>
          <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-suave">
            {CLAVES.map((clave) => (
              <li key={clave} className="flex items-center gap-2">
                <Icono nombre="check" className="size-4 text-tinta" />
                {clave}
              </li>
            ))}
          </ul>
        </div>

        {/* Abanico de piezas de tres marcas de ejemplo. */}
        <div className="relative mx-auto aspect-[5/4] w-full max-w-[540px]" aria-hidden>
          <div className="absolute left-0 top-[16%] w-[46%] -rotate-6">
            <Publicacion marca={ALBA.marca} pieza={ALBA.post} />
          </div>
          <div className="absolute right-0 top-[20%] w-[33%] rotate-6">
            <Historia marca={NOGAL.marca} pieza={NOGAL.historia} />
          </div>
          <div className="absolute left-[31%] top-0 z-10 w-[40%]">
            <Reel marca={LUMBRE.marca} pieza={LUMBRE.reel} />
          </div>
        </div>
      </div>
    </section>
  );
}
