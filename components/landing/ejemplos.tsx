"use client";

import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import { fuentes, TIPOGRAFIAS } from "@/lib/marca";
import { Resalte, Seccion } from "./base";
import { EJEMPLOS, NOMBRE, type Ejemplo } from "./contenido";

const TRATO = { vos: "De vos", usted: "De usted", tu: "De tú" };

// El carrusel dibuja las piezas reales con las plantillas del panel: es lo más pesado de la página, así que se
// carga aparte y después de que la página ya se ve. Mientras tanto queda el lugar reservado (sin saltos).
const CarruselFormatos = dynamic(() => import("./carrusel-formatos").then((m) => m.CarruselFormatos), {
  ssr: false,
  loading: () => <div className="mx-auto aspect-[9/16] w-[min(72vw,300px)] rounded-2xl bg-realce" />,
});

// Lo que la marca carga una sola vez: colores, tipografía y forma de hablar. Los colores cambian con transición.
function Ficha({ ejemplo }: { ejemplo: Ejemplo }) {
  const { marca, tono } = ejemplo;
  const { titulo, texto } = fuentes(marca);
  const nombres = [...new Set([marca.tipografia, marca.tipografiaTexto])].map((clave) => TIPOGRAFIAS[clave].nombre);
  const colores = [marca.colores.primario, marca.colores.acento, marca.colores.fondo];

  return (
    <dl className="mt-7 flex flex-wrap gap-x-8 gap-y-5 text-sm">
      <div>
        <dt className="font-medium text-suave">Colores</dt>
        <dd className="mt-2 flex gap-1.5">
          {colores.map((color, i) => (
            <span key={i} className="color-marca size-6 rounded-full ring-1 ring-black/10" style={{ background: color }} />
          ))}
        </dd>
      </div>
      <div>
        <dt className="font-medium text-suave">Tipografía</dt>
        <dd className="mt-2 text-[15px] font-semibold">
          <span style={{ fontFamily: titulo }}>{nombres[0]}</span>
          {nombres[1] && <span style={{ fontFamily: texto, fontWeight: 500 }}> y {nombres[1]}</span>}
        </dd>
      </div>
      <div>
        <dt className="font-medium text-suave">Cómo habla</dt>
        <dd className="mt-2 text-[15px] font-semibold">{[TRATO[marca.voz.trato], ...tono].join(" · ")}</dd>
      </div>
    </dl>
  );
}

// Ejemplos: el corazón de la página. A la izquierda los rubros (pestañas) y la ficha de la marca; a la derecha, el
// carrusel con la publicación, el carrusel, la historia y el reel de esa marca.
export function Ejemplos() {
  const [elegido, setElegido] = useState(0);
  const pestanas = useRef<(HTMLButtonElement | null)[]>([]);
  const ejemplo = EJEMPLOS[elegido];

  // Flechas, Inicio y Fin recorren las pestañas (patrón de pestañas accesibles).
  function teclas(e: React.KeyboardEvent, i: number) {
    const total = EJEMPLOS.length;
    const destino =
      e.key === "ArrowRight" ? (i + 1) % total : e.key === "ArrowLeft" ? (i - 1 + total) % total : e.key === "Home" ? 0 : e.key === "End" ? total - 1 : null;
    if (destino === null) return;
    e.preventDefault();
    setElegido(destino);
    pestanas.current[destino]?.focus();
  }

  return (
    <Seccion
      id="ejemplos"
      etiqueta="Ejemplos"
      titulo={
        <>
          Se adapta a tu marca, <Resalte>sea cual sea tu rubro.</Resalte>
        </>
      }
    >
      <div className="grid items-center gap-12 lg:grid-cols-[1fr_auto] lg:gap-16">
        <div className="min-w-0">
          <p className="max-w-xl text-[17px] leading-relaxed text-suave">
            La primera es la cuenta real de {NOMBRE}. Las otras tres marcas son inventadas y salen de las mismas plantillas:
            cambian el logo, los colores, la tipografía y la forma de hablar. Elegí un rubro y pasá con las flechas entre
            publicación, carrusel, historia y reel.
          </p>
          <div role="tablist" aria-label="Rubros de ejemplo" className="mt-7 flex flex-wrap gap-2.5">
            {EJEMPLOS.map((e, i) => (
              <button
                key={e.marca.id}
                ref={(el) => {
                  pestanas.current[i] = el;
                }}
                type="button"
                role="tab"
                id={`rubro-${e.marca.id}`}
                aria-selected={i === elegido}
                aria-controls="panel-rubro"
                tabIndex={i === elegido ? 0 : -1}
                onClick={() => setElegido(i)}
                onKeyDown={(ev) => teclas(ev, i)}
                className={`min-h-11 rounded-full px-5 text-[15px] font-semibold transition ${
                  i === elegido ? "bg-tinta text-fondo" : "border border-linea bg-panel text-tinta hover:border-tinta"
                }`}
              >
                {e.marca.rubro}
              </button>
            ))}
          </div>
          <Ficha ejemplo={ejemplo} />
        </div>

        <div id="panel-rubro" role="tabpanel" aria-labelledby={`rubro-${ejemplo.marca.id}`} className="min-w-0">
          <CarruselFormatos ejemplo={ejemplo} />
        </div>
      </div>
    </Seccion>
  );
}
