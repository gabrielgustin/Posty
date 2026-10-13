"use client";

import { useState } from "react";
import { LogoEstudio } from "@/components/piezas/base";
import { fuentes, TIPOGRAFIAS } from "@/lib/marca";
import { PLANES } from "@/lib/tipos";
import { Seccion } from "./base";
import { EJEMPLOS, NOMBRE, type Ejemplo } from "./contenido";
import { Carrusel, Historia, Publicacion, Reel } from "./piezas";

const TRATO = { vos: "De vos", usted: "De usted", tu: "De tú" };

// En pantallas chicas la ficha va en dos columnas y estos bloques ocupan las dos.
const ANCHO_COMPLETO = "col-span-2 lg:col-span-1";

function Dato({ nombre, className, children }: { nombre: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={className}>
      <p className="text-xs font-medium text-suave">{nombre}</p>
      <div className="mt-2.5">{children}</div>
    </div>
  );
}

// Resumen del perfil de la marca: lo que el cliente carga una sola vez.
function Ficha({ ejemplo }: { ejemplo: Ejemplo }) {
  const { marca, tono } = ejemplo;
  const { titulo, texto } = fuentes(marca);
  const nombres = [...new Set([marca.tipografia, marca.tipografiaTexto])].map((clave) => TIPOGRAFIAS[clave].nombre);

  return (
    <div className="grid grid-cols-2 gap-6 rounded-2xl border border-linea bg-panel p-5 lg:grid-cols-[1.2fr_1fr_1fr_1fr] lg:items-center lg:p-6">
      <div className={`rounded-xl p-4 ${ANCHO_COMPLETO}`} style={{ background: marca.colores.primario }}>
        <LogoEstudio estudio={marca} alto={38} color="#fff" />
      </div>
      <Dato nombre="Colores">
        <div className="flex gap-1.5">
          {Object.values(marca.colores).map((color) => (
            <span key={color} className="size-7 rounded-full ring-1 ring-black/10" style={{ background: color }} />
          ))}
        </div>
      </Dato>
      <Dato nombre="Tipografía">
        <p className="text-[15px] leading-7">
          <span style={{ fontFamily: titulo, fontWeight: 700 }}>{nombres[0]}</span>
          {nombres[1] && <span style={{ fontFamily: texto }}> y {nombres[1]}</span>}
        </p>
      </Dato>
      <Dato nombre="Cómo habla" className={ANCHO_COMPLETO}>
        <p className="text-[15px] leading-7">{[TRATO[marca.voz.trato], ...tono].join(" · ")}</p>
      </Dato>
    </div>
  );
}

function Etiqueta({ children }: { children: React.ReactNode }) {
  return <p className="mt-3 text-center text-[13px] text-suave">{children}</p>;
}

export function Ejemplos() {
  const [elegido, setElegido] = useState(0);
  const ejemplo = EJEMPLOS[elegido];
  const { marca } = ejemplo;
  const ancha = "w-[72vw] min-w-0 max-w-80 shrink-0 snap-center md:w-auto md:max-w-none";
  const angosta = "w-[50.6vw] min-w-0 max-w-[225px] shrink-0 snap-center md:w-auto md:max-w-none";

  return (
    <Seccion
      id="ejemplos"
      titulo="Se adapta a tu marca, sea cual sea tu rubro"
      bajada={`Estas cuatro marcas son inventadas. Las piezas salen de las mismas plantillas de ${NOMBRE}: cambian el logo, los colores, la tipografía y la forma de hablar.`}
    >
      <div role="tablist" aria-label="Rubros de ejemplo" className="sin-barra -mx-5 flex gap-2 overflow-x-auto px-5 md:mx-0 md:px-0">
        {EJEMPLOS.map((e, i) => (
          <button
            key={e.marca.id}
            type="button"
            role="tab"
            aria-selected={i === elegido}
            onClick={() => setElegido(i)}
            className={`min-h-10 shrink-0 rounded-full px-4 text-sm font-medium transition ${
              i === elegido ? "bg-tinta text-fondo" : "border border-linea bg-panel text-suave hover:text-tinta"
            }`}
          >
            {e.marca.rubro}
          </button>
        ))}
      </div>

      <div role="tabpanel" aria-label={marca.rubro} className="mt-6">
        <Ficha ejemplo={ejemplo} />

        {/* En el celular las piezas se recorren de costado; desde tablet van las cuatro en fila, a la misma altura. */}
        <div
          key={marca.id}
          className="sin-barra -mx-5 mt-8 flex snap-x gap-4 overflow-x-auto px-5 pb-2 md:mx-0 md:grid md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,0.703fr)_minmax(0,0.703fr)] md:gap-5 md:overflow-visible md:px-0"
        >
          <div className={ancha}>
            <Publicacion marca={marca} pieza={ejemplo.post} />
            <Etiqueta>Publicación</Etiqueta>
          </div>
          <div className={ancha}>
            <Carrusel marca={marca} pieza={ejemplo.carrusel} />
          </div>
          <div className={angosta}>
            <Historia marca={marca} pieza={ejemplo.historia} escena="lista" />
            <Etiqueta>Historia · dura 24 horas</Etiqueta>
          </div>
          <div className={angosta}>
            <Reel marca={marca} pieza={ejemplo.reel} />
            <Etiqueta>Reel · video corto · plan {PLANES.avanzado.nombre}</Etiqueta>
          </div>
        </div>
      </div>
    </Seccion>
  );
}
