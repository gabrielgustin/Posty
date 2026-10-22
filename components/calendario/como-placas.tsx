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
  // Si en el paso "Tu mes" la persona pidió usar sus fotos.
  usarFotos: boolean;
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
  etiqueta,
  descripcion,
  motivo,
  muestra,
  children,
}: {
  modo: ModoPlacas;
  onElegir(id: ModoPlacas): void;
  id: ModoPlacas;
  titulo: string;
  etiqueta?: string;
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
            {etiqueta && <span className="rounded-full bg-realce px-2 py-0.5 text-xs font-semibold text-suave">{etiqueta}</span>}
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

export function ComoPlacas({ estudio, real, medios, publicaciones, piezas, usarFotos, onArmar, onVolver, onCerrar }: Propiedades) {
  const { nombre } = usePlataforma();
  const guardado = estudio.estiloPlacas;
  const fotos = PLANES[estudio.plan].fotosPropias ? (estudio.fotos ?? []) : [];

  const motivoFotos = !PLANES[estudio.plan].fotosPropias
    ? "Subir tus fotos es del plan Imparable."
    : fotos.length === 0
      ? "Todavía no cargaste fotos. Subilas en el perfil de tu marca."
      : null;
  const motivoIA =
    estudio.plan !== "avanzado"
      ? "Los fondos con IA son del plan Imparable."
      : !real
        ? "Disponible con tu cuenta, no en la demostración."
        : !medios
          ? "Todavía no está conectado."
          : publicaciones === 0
            ? "Este mes no hay publicaciones, solo historias."
            : null;

  const disponible = (m: ModoPlacas) => (m === "fotos" ? !motivoFotos : m === "ia" ? !motivoIA : true);
  const [modo, setModo] = useState<ModoPlacas>(() => {
    const previo = guardado?.modo;
    if (previo && disponible(previo) && !(previo === "fotos" && !usarFotos)) return previo;
    return usarFotos && !motivoFotos ? "fotos" : "diseno";
  });
  const [categoria, setCategoria] = useState<Categoria | undefined>(guardado?.categoria);
  const [ahorro, setAhorro] = useState(guardado?.ahorro ?? false);
  const [confirmaIA, setConfirmaIA] = useState(false);

  const afines = categoriasDe(estudio);
  const sugeridas = afines.slice(0, 3);
  const puedeArmar = modo !== "ia" || confirmaIA;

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
            disabled={!puedeArmar}
            onClick={() =>
              onArmar({
                modo,
                ...(modo === "diseno" && categoria ? { categoria } : {}),
                ahorro,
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
          etiqueta="Gratis · recomendada"
          descripcion="Fondos dibujados con los colores de tu marca. Cada pieza lleva uno distinto."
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
          id="fotos"
          titulo="Tus fotos"
          descripcion={`Repartimos tus ${fotos.length} ${fotos.length === 1 ? "foto" : "fotos"} entre las portadas, la que mejor va con cada tema.`}
          motivo={motivoFotos}
          muestra={
            <Tira>
              {fotos.slice(0, 3).map((f) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={f.id} src={f.src} alt="" className="aspect-[4/5] w-full rounded-md object-cover" loading="lazy" />
              ))}
              {fotos.length === 0 &&
                [0, 1, 2].map((i) => <span key={i} className="block aspect-[4/5] w-full rounded-md border border-dashed border-linea" />)}
            </Tira>
          }
        />

        <Tarjeta
          modo={modo}
          onElegir={setModo}
          id="liso"
          titulo="Color liso de tu marca"
          etiqueta="Gratis"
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

        <Tarjeta
          modo={modo}
          onElegir={setModo}
          id="ia"
          titulo="Fondos con IA"
          etiqueta="Plan Imparable"
          descripcion="Una imagen única para cada publicación, creada con tus colores."
          motivo={motivoIA}
          muestra={
            <Tira>
              {[0, 1, 2].map((i) => (
                <span
                  key={i}
                  className="grid aspect-[4/5] w-full place-items-center rounded-md bg-gradient-to-br from-coral/50 via-sol/40 to-cielo/50 text-tinta/70"
                >
                  <Icono nombre="foto" className="size-4" />
                </span>
              ))}
            </Tira>
          }
        >
          <p className="mt-3 text-[13px]">
            Se crean solo para las publicaciones (no historias). Usa {publicaciones === 1 ? "1" : `hasta ${publicaciones}`} de tus fondos
            con IA del mes. Si alguno no sale, esa pieza queda con un fondo de diseño.
          </p>
          <label className="mt-3 flex cursor-pointer items-start gap-3 rounded-xl bg-realce p-3 text-sm">
            <input
              type="checkbox"
              checked={confirmaIA}
              onChange={(e) => setConfirmaIA(e.target.checked)}
              className="mt-0.5 size-4 shrink-0 accent-[var(--coral)]"
            />
            <span className="font-semibold">
              Sí, quiero usar {publicaciones === 1 ? "1 fondo" : `hasta ${publicaciones} fondos`} con IA de este mes
            </span>
          </label>
        </Tarjeta>

        <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-linea bg-panel p-3.5 sm:p-4">
          <input
            type="checkbox"
            role="switch"
            checked={ahorro}
            onChange={(e) => setAhorro(e.target.checked)}
            className="mt-0.5 size-4 shrink-0 accent-[var(--coral)]"
          />
          <span>
            <span className="block font-titulo text-[15px] font-bold">Modo ahorro de IA</span>
            <span className="block text-[13px] text-suave">Gasta menos: no compara con piezas anteriores y redacta una sola vez.</span>
          </span>
        </label>
      </div>
    </VentanaDelMes>
  );
}
