"use client";

import { useEffect, useMemo, useState } from "react";
import { Escalado } from "@/components/piezas/base";
import { PlantillaPost, POST } from "@/components/piezas/post";
import { Boton, Icono } from "@/components/ui";
import { usePlataforma } from "@/components/plataforma";
import type { DisenoPieza } from "@/lib/diseno/esquema";
import { disenoPorDefecto } from "@/lib/diseno/por-defecto";
import { categoriasDe } from "@/lib/fondos/elegir";
import { disenoConFondo, FACTOR_MEDICION, rasterizar } from "@/lib/fondos/diseno";
import { FONDOS, fondoPorId, lienzoDe, paramsPorDefecto, svgDeFondo } from "@/lib/fondos/registro";
import { CATEGORIAS, type Categoria, type DefinicionFondo } from "@/lib/fondos/tipos";
import { PLANES, type Estudio, type EstiloPlacas, type ModoPlacas } from "@/lib/tipos";
import { VentanaDelMes } from "./ventana-del-mes";

// Paso previo al armado: cómo querés las placas (el fondo de cada pieza) y si querés gastar menos IA.
// La elección se guarda en el perfil de la cuenta para que el mes siguiente venga preseleccionada.

interface Propiedades {
  estudio: Estudio;
  // Cuenta real (con sesión): los fondos con IA solo existen ahí.
  real: boolean;
  // El servidor tiene conectado el servicio de imágenes.
  medios: boolean;
  // Cuántas publicaciones (post, carrusel y reel) se van a armar: cada una puede llevar un fondo con IA.
  publicaciones: number;
  piezas: number;
  onArmar(estilo: EstiloPlacas): void;
  onVolver(): void;
  onCerrar(): void;
}

const LISO = fondoPorId("color-liso");
const ORDEN: Categoria[] = ["minimalista", "geometrico", "textura", "elegante", "organico", "vibrante"];

// Hasta tres fondos reales del catálogo de una categoría, siempre los mismos (alfabético por id).
function muestrasDe(categoria: Categoria): DefinicionFondo[] {
  return FONDOS.filter((f) => f.categoria === categoria && !f.manual)
    .sort((a, b) => a.id.localeCompare(b.id))
    .filter((_, i, todos) => i % Math.max(1, Math.floor(todos.length / 3)) === 0)
    .slice(0, 3);
}

// Placa de ejemplo en chico: la misma plantilla que dibuja la pieza, con el fondo elegido, un título corto
// con la tipografía y los colores de la marca y el contraste ya resuelto (se mide sobre el fondo, igual
// que al armar el mes). Mientras se mide, se ve el fondo solo.
function Miniatura({ def, estudio, variante }: { def: DefinicionFondo; estudio: Estudio; variante?: "primario" | "secundario" }) {
  const fondo = useMemo(
    () => ({
      tipo: "codigo" as const,
      id: def.id,
      variante: variante ?? def.variante ?? ("primario" as const),
      params: paramsPorDefecto(def),
    }),
    [def, variante],
  );
  const pieza = useMemo(
    () => ({
      id: `ejemplo-${def.id}`,
      formato: "post" as const,
      area: estudio.areas[0] ?? "Tu marca",
      contenido: {
        titulo: "Un título que se lee bien",
        bajada: "",
        puntos: [],
        cierre: "",
        texto: "",
        hashtags: [],
      },
    }),
    [def.id, estudio.areas],
  );
  const [diseno, setDiseno] = useState<DisenoPieza | null>(null);

  useEffect(() => {
    let vigente = true;
    const lienzo = lienzoDe("post");
    const svg = svgDeFondo(fondo, estudio, lienzo, `m-${def.id}`);
    if (!svg) return;
    rasterizar(svg, Math.round(lienzo.ancho * FACTOR_MEDICION), Math.round(lienzo.alto * FACTOR_MEDICION))
      .then((px) => vigente && setDiseno(disenoConFondo(pieza, estudio, fondo, px)))
      .catch(() => {});
    return () => {
      vigente = false;
    };
  }, [fondo, estudio, pieza, def.id]);

  const aDibujar = diseno ? { ...pieza, contenido: { ...pieza.contenido, diseno } } : null;
  const base = useMemo(() => disenoPorDefecto(pieza, estudio), [pieza, estudio]);
  const sinMedir = { ...pieza, contenido: { ...pieza.contenido, diseno: { ...base, fondo } } };
  return (
    <Escalado ancho={POST.ancho} alto={POST.alto} className="rounded-md ring-1 ring-black/10">
      <PlantillaPost estudio={estudio} pieza={aDibujar ?? sinMedir} />
    </Escalado>
  );
}

function Tira({ children }: { children: React.ReactNode }) {
  return <div className="grid w-full max-w-[21rem] grid-cols-3 gap-2 sm:w-[19rem]">{children}</div>;
}

function Tarjeta({
  modo,
  onElegir,
  id,
  titulo,
  descripcion,
  motivo,
  muestra,
  children,
}: {
  modo: ModoPlacas;
  onElegir(id: ModoPlacas): void;
  id: ModoPlacas;
  titulo: string;
  descripcion: string;
  motivo?: string | null;
  muestra: React.ReactNode;
  children?: React.ReactNode;
}) {
  const elegida = modo === id;
  const bloqueada = Boolean(motivo);
  return (
    <div
      className={`rounded-2xl border p-3.5 transition sm:p-4 ${
        elegida ? "border-coral bg-panel ring-2 ring-coral/30" : "border-linea bg-panel"
      } ${bloqueada ? "opacity-60" : ""}`}
    >
      <button
        type="button"
        role="radio"
        aria-checked={elegida}
        disabled={bloqueada}
        onClick={() => onElegir(id)}
        className="flex w-full items-start gap-3 text-left disabled:cursor-not-allowed"
      >
        <span
          className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border ${
            elegida ? "border-coral bg-coral text-sobre-coral" : "border-linea"
          }`}
        >
          {elegida && <Icono nombre="check" className="size-3" />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-titulo text-[15px] font-bold">{titulo}</span>
          </span>
          <span className="mt-0.5 block text-[13px] text-suave">{bloqueada ? motivo : descripcion}</span>
        </span>
        <span className="hidden shrink-0 sm:block" aria-hidden>
          {muestra}
        </span>
      </button>
      <div className="mt-3 sm:hidden" aria-hidden>
        {muestra}
      </div>
      {elegida && children}
    </div>
  );
}

export function ComoPlacas({ estudio, piezas, onArmar, onVolver, onCerrar }: Propiedades) {
  const { nombre } = usePlataforma();
  const guardado = estudio.estiloPlacas;
  // Los fondos con IA ya no son una opción aparte: los pone Posty solo dentro de «Fondos de diseño» (ver armado.ts).
  const disponible = (m: ModoPlacas) => m === "diseno" || m === "liso";
  const [modo, setModo] = useState<ModoPlacas>(() => {
    const previo = guardado?.modo;
    return previo && disponible(previo) ? previo : "diseno";
  });
  const [categoria, setCategoria] = useState<Categoria | undefined>(guardado?.categoria);

  const afines = categoriasDe(estudio);
  const sugeridas = afines.slice(0, 3);

  const chip = (activo: boolean) =>
    `inline-flex min-h-11 items-center rounded-full border px-3 py-1.5 text-[13px] font-semibold transition ${
      activo ? "border-coral bg-coral text-sobre-coral" : "border-linea hover:bg-realce"
    }`;

  return (
    <VentanaDelMes
      paso={2}
      titulo="¿Cómo querés tus placas?"
      descripcion={`Elegí el fondo de las ${piezas} ${piezas === 1 ? "pieza" : "piezas"} del mes. Después podés cambiar cada una.`}
      etiquetaCerrar="Cerrar (la propuesta queda guardada)"
      onCerrar={onCerrar}
      pie={
        <>
          <Boton variante="sutil" onClick={onVolver}>
            <Icono nombre="izquierda" className="size-4" />
            Volver
          </Boton>
          <Boton
            variante="primario"
            className="min-h-12 sm:min-w-60"
            onClick={() =>
              onArmar({
                modo,
                ...(modo === "diseno" && categoria ? { categoria } : {}),
                ahorro: false, // el modo ahorro ya no se ofrece
              })
            }
          >
            <Icono nombre="check" className="size-4" />
            Armar {piezas} {piezas === 1 ? "pieza" : "piezas"}
          </Boton>
        </>
      }
    >
      <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4 sm:px-7 sm:py-5" role="radiogroup" aria-label="Cómo querés tus placas">
        <Tarjeta
          modo={modo}
          onElegir={setModo}
          id="diseno"
          titulo="Fondos de diseño"
          descripcion={
            PLANES[estudio.plan].fotosPropias
              ? "Fondos dibujados con los colores de tu marca, elegidos para cada tema. Algunas publicaciones llevan además una imagen única creada para tu marca."
              : "Fondos dibujados con los colores de tu marca, elegidos para cada tema."
          }
          muestra={
            <Tira>
              {(categoria ? muestrasDe(categoria) : sugeridas.map((c) => muestrasDe(c)[0]).filter(Boolean)).map((d) => (
                <Miniatura key={d.id} def={d} estudio={estudio} />
              ))}
            </Tira>
          }
        >
          <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Estilo de los fondos">
            <button type="button" aria-pressed={!categoria} onClick={() => setCategoria(undefined)} className={chip(!categoria)}>
              Que elija {nombre}
            </button>
            {ORDEN.map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={categoria === c}
                onClick={() => setCategoria(c)}
                className={chip(categoria === c)}
              >
                {CATEGORIAS[c]}
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-suave">
            {categoria
              ? `Todas las piezas usan fondos ${CATEGORIAS[categoria].toLowerCase()}s, sin repetir el de la pieza anterior.`
              : `${nombre} elige según la tipografía de tu marca: ${sugeridas.map((c) => CATEGORIAS[c].toLowerCase()).join(", ")}.`}
          </p>
        </Tarjeta>

        <Tarjeta
          modo={modo}
          onElegir={setModo}
          id="liso"
          titulo="Color liso de tu marca"
          descripcion="Un solo color, sin dibujos: alternamos el principal y el secundario, y el texto se ajusta para que se lea bien."
          muestra={
            <Tira>
              {LISO && (
                <>
                  <Miniatura def={LISO} estudio={estudio} variante="primario" />
                  <Miniatura def={LISO} estudio={estudio} variante="secundario" />
                  <Miniatura def={LISO} estudio={estudio} variante="primario" />
                </>
              )}
            </Tira>
          }
        />

      </div>
    </VentanaDelMes>
  );
}
