"use client";

import { useEffect, useState } from "react";
import { Escalado } from "@/components/piezas/base";
import { PlantillaPost, POST } from "@/components/piezas/post";
import { EscenaVertical, VERTICAL } from "@/components/piezas/vertical";
import { useEstudio } from "@/components/proveedor-datos";
import { imagenesDe, videoDe } from "@/lib/exportar";
import { disenoConFondo, FACTOR_MEDICION, rasterizar } from "@/lib/fondos/diseno";
import { FONDOS, lienzoDe, paramsPorDefecto, svgDeFondo } from "@/lib/fondos/registro";
import { CATEGORIAS, type Categoria, type DefinicionFondo } from "@/lib/fondos/tipos";
import type { Estudio, Formato, Pieza } from "@/lib/tipos";

// Muestra interna (solo desarrollo): cada fondo con la marca actual y dos paletas de prueba, dibujado con
// la plantilla real y con el contraste ya ajustado. "PNG" exporta la pieza como la descarga de verdad.

const PRUEBAS: { nombre: string; colores: Estudio["colores"] }[] = [
  { nombre: "Clara y cálida", colores: { primario: "#F6E7C8", secundario: "#E9B872", acento: "#C2410C", fondo: "#FFF8EC" } },
  { nombre: "Saturada", colores: { primario: "#7C3AED", secundario: "#22D3EE", acento: "#FACC15", fondo: "#F4F4F5" } },
];

const CONTENIDO = {
  titulo: "Qué hacer en los primeros días",
  bajada: "Tres pasos simples para empezar bien",
  puntos: [{ titulo: "Juntá los papeles" }, { titulo: "Pedí asesoramiento" }, { titulo: "Guardá todo por escrito" }],
  cierre: "Escribinos y lo vemos juntos",
  texto: "",
  hashtags: [],
};

function piezaDe(estudio: Estudio, formato: Formato, def: DefinicionFondo): Pieza {
  return {
    id: `muestra-${def.id}`,
    estudioId: estudio.id,
    formato,
    area: estudio.areas[0] ?? "Novedades",
    tema: def.nombre,
    fecha: "2026-01-01",
    hora: "10:00",
    estado: "pendiente",
    version: 1,
    actualizada: "2026-01-01T00:00:00Z",
    contenido: CONTENIDO,
  };
}

function Tarjeta({ estudio, formato, def }: { estudio: Estudio; formato: Formato; def: DefinicionFondo }) {
  const [pieza, setPieza] = useState<Pieza | null>(null);
  const [png, setPng] = useState<string | null>(null);
  const [video, setVideo] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    const base = piezaDe(estudio, formato, def);
    const fondo = { tipo: "codigo" as const, id: def.id, variante: "primario" as const, params: paramsPorDefecto(def) };
    const lienzo = lienzoDe(formato);
    const svg = svgDeFondo(fondo, estudio, lienzo, "medir")!;
    void rasterizar(svg, Math.round(lienzo.ancho * FACTOR_MEDICION), Math.round(lienzo.alto * FACTOR_MEDICION)).then((px) => {
      if (vivo) setPieza({ ...base, contenido: { ...base.contenido, diseno: disenoConFondo(base, estudio, fondo, px) } });
    });
    return () => {
      vivo = false;
    };
  }, [estudio, formato, def]);

  async function exportar() {
    if (!pieza) return;
    const [imagen] = await imagenesDe(estudio, pieza, [0]);
    setPng(URL.createObjectURL(imagen.blob));
  }

  // El reel completo, grabado como lo descarga la persona (sin clip: las escenas con el fondo).
  async function grabar() {
    if (!pieza) return;
    const v = await videoDe(estudio, { ...pieza, formato: "reel" });
    setVideo(URL.createObjectURL(v.blob));
  }

  const vertical = formato === "historia";
  const d = pieza?.contenido.diseno;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="grid grid-cols-2 gap-1.5">
        <Escalado ancho={POST.ancho} alto={vertical ? VERTICAL.alto : POST.alto} className="rounded-md">
          {pieza &&
            (vertical ? (
              <EscenaVertical estudio={estudio} pieza={pieza} escena={{ tipo: "portada" }} />
            ) : (
              <PlantillaPost estudio={estudio} pieza={pieza} />
            ))}
        </Escalado>
        {png ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={png} alt="PNG exportado" className="w-full rounded-md" data-png={def.id} />
        ) : (
          <button onClick={() => void exportar()} className="rounded-md border border-dashed text-xs text-neutral-500" data-exportar={def.id}>
            PNG
          </button>
        )}
      </div>
      {vertical &&
        (video ? (
          <video src={video} controls muted className="w-full rounded-md" data-video={def.id} />
        ) : (
          <button onClick={() => void grabar()} className="rounded-md border border-dashed py-1 text-xs text-neutral-500" data-grabar={def.id}>
            Reel
          </button>
        ))}
      <p className="text-[11px] text-neutral-500">
        {estudio.nombre}
        {d && (d.oscurecer > 0 ? ` · capa ${Math.round(d.oscurecer * 100)} %` : "")}
        {d?.colores.texto ? ` · texto ${d.colores.texto}` : ""}
      </p>
    </div>
  );
}

export function MuestraFondos() {
  const { estudio } = useEstudio();
  const [categoria, setCategoria] = useState<Categoria>("minimalista");
  const [formato, setFormato] = useState<Formato>("post");
  if (!estudio) return null;
  const marcas: Estudio[] = [estudio, ...PRUEBAS.map((p) => ({ ...estudio, id: `${estudio.id}-${p.nombre}`, nombre: p.nombre, colores: p.colores }))];
  const lista = FONDOS.filter((f) => f.categoria === categoria);

  return (
    <div className="mx-auto max-w-6xl p-4">
      <h1 className="text-xl font-semibold">Fondos ({FONDOS.length})</h1>
      <div className="mt-3 flex flex-wrap gap-2 text-sm">
        {(Object.keys(CATEGORIAS) as Categoria[]).map((c) => (
          <button key={c} onClick={() => setCategoria(c)} className={`rounded-full border px-3 py-1 ${c === categoria ? "bg-neutral-900 text-white" : ""}`}>
            {CATEGORIAS[c]} ({FONDOS.filter((f) => f.categoria === c).length})
          </button>
        ))}
        <button onClick={() => setFormato(formato === "post" ? "historia" : "post")} className="ml-auto rounded-full border px-3 py-1">
          {formato === "post" ? "Ver historias" : "Ver posts"}
        </button>
      </div>
      <div className="mt-4 flex flex-col gap-6">
        {lista.map((def) => (
          <section key={def.id}>
            <h2 className="text-sm font-semibold">
              {def.nombre} <span className="font-normal text-neutral-500">· {def.id}</span>
            </h2>
            <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {marcas.map((m) => (
                <Tarjeta key={m.id + formato} estudio={m} formato={formato} def={def} />
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
