"use client";

import { useEffect, useRef, useState } from "react";
import { LogoEstudio } from "@/components/piezas/base";
import { Cuadro, cantidadDePlacas, Placa } from "@/components/resumen/placas";
import type { Estudio, Pieza } from "@/lib/tipos";

// Simulación del perfil de Instagram de la marca dentro de un iPhone 17 Pro Max: bio, destacadas, pestañas y la grilla con
// las publicaciones del plan, todo en una pantalla que se desplaza. Al tocar una publicación se abre como en Instagram
// (carrusel que se desliza y texto). La pantalla se dibuja siempre a 440 × 956 (los puntos del teléfono real) y se achica
// con una transformación, así se ve igual de fiel en un celular, una tablet o una computadora.

const ANCHO = 440;
const ALTO = 956;
const FONDO = "#0c1014";
const TARJETA = "#1b1f26";
const ENLACE = "#8da1ff";
const SUAVE = "#a9afb8";
// Franjas fijas de la pantalla: barra de estado + encabezado arriba, barra de pestañas abajo.
const ARRIBA = 54 + 46;
const ABAJO = 84;

const diaYMes = (iso: string) =>
  new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`));

// Texto con los #hashtags y @usuarios en el color de enlace, como en Instagram.
function ConEnlaces({ texto }: { texto: string }) {
  return (
    <>
      {texto.split(/([#@][\p{L}\p{N}_.]+)/u).map((parte, i) =>
        /^[#@]/.test(parte) ? (
          <span key={i} style={{ color: ENLACE }}>
            {parte}
          </span>
        ) : (
          parte
        ),
      )}
    </>
  );
}

// ── Iconos (trazo simple, como los de Instagram) ───────────────────────────────────────────────
function Ico({ children, tam = 24, relleno = false }: { children: React.ReactNode; tam?: number; relleno?: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={tam}
      height={tam}
      fill={relleno ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {children}
    </svg>
  );
}
const IcoInicio = ({ relleno = false }: { relleno?: boolean }) => (
  <Ico relleno={relleno}>
    <path d="M3.5 10.5L12 3l8.5 7.5V20a1 1 0 01-1 1H15v-6.5H9V21H4.5a1 1 0 01-1-1v-9.5z" />
  </Ico>
);
const IcoBuscar = () => (
  <Ico>
    <circle cx="11" cy="11" r="7" />
    <path d="M20.5 20.5L16 16" />
  </Ico>
);
const IcoReels = () => (
  <Ico>
    <rect x="3.5" y="3.5" width="17" height="17" rx="4.5" />
    <path d="M3.8 9h16.4M9 3.6l3 5.4M14.5 3.6l3 5.4" />
    <path d="M10.5 12.8l4 2.4-4 2.4z" fill="currentColor" />
  </Ico>
);
const IcoEnviar = () => (
  <Ico>
    <path d="M21 3.5L10 14M21 3.5l-6.5 17-4-6.5-6.5-4 17-6.5z" />
  </Ico>
);
const IcoCorazon = () => (
  <Ico>
    <path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0112 7.4 4.3 4.3 0 0119.5 10c0 5.4-7.5 10-7.5 10z" />
  </Ico>
);
const IcoComentario = () => (
  <Ico>
    <path d="M20 11.5a8 8 0 01-11.8 7L4 20l1.5-4A8 8 0 1120 11.5z" />
  </Ico>
);
const IcoGuardar = () => (
  <Ico>
    <path d="M6.5 4h11v16.5l-5.5-4-5.5 4V4z" />
  </Ico>
);
const IcoGrilla = () => (
  <Ico>
    <rect x="3.5" y="3.5" width="17" height="17" rx="1.5" />
    <path d="M3.5 9.2h17M3.5 14.8h17M9.2 3.5v17M14.8 3.5v17" />
  </Ico>
);

function BarraDeEstado() {
  return (
    <div className="absolute inset-x-0 top-0 z-30 flex h-[54px] items-end justify-between px-[38px] pb-[7px] text-white">
      <span className="text-[17px] font-semibold tracking-tight">9:41</span>
      <span className="flex items-center gap-[6px]" aria-hidden>
        <svg width="18" height="12" viewBox="0 0 18 12" fill="currentColor">
          <rect x="0" y="8" width="3" height="4" rx="1" />
          <rect x="5" y="5.5" width="3" height="6.5" rx="1" />
          <rect x="10" y="3" width="3" height="9" rx="1" />
          <rect x="15" y="0" width="3" height="12" rx="1" />
        </svg>
        <svg width="17" height="12" viewBox="0 0 17 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
          <path d="M1 4.2a10 10 0 0115 0M3.6 7a6.3 6.3 0 019.8 0" />
          <circle cx="8.5" cy="10" r="1.2" fill="currentColor" stroke="none" />
        </svg>
        <svg width="27" height="13" viewBox="0 0 27 13" fill="none">
          <rect x="0.5" y="0.5" width="23" height="12" rx="3.8" stroke="currentColor" opacity="0.45" />
          <rect x="2" y="2" width="20" height="9" rx="2.5" fill="currentColor" />
          <path d="M25 4.5v4c.9-.3 1.5-1.2 1.5-2s-.6-1.7-1.5-2z" fill="currentColor" opacity="0.5" />
        </svg>
      </span>
    </div>
  );
}

function Avatar({ estudio, tam, anillo = false }: { estudio: Estudio; tam: number; anillo?: boolean }) {
  return (
    <span
      className="grid shrink-0 place-items-center rounded-full"
      style={{ width: tam, height: tam, padding: anillo ? 3 : 0, background: anillo ? "linear-gradient(135deg,#f9ce34,#ee2a7b,#6228d7)" : undefined }}
    >
      <span
        className="grid size-full place-items-center overflow-hidden rounded-full"
        style={{ background: estudio.colores.primario, border: anillo ? `3px solid ${FONDO}` : `1px solid rgba(255,255,255,.14)` }}
      >
        <LogoEstudio estudio={estudio} alto={Math.round(tam * 0.55)} soloSimbolo color={estudio.colores.fondo} />
      </span>
    </span>
  );
}

// ── Una publicación abierta, como en el feed de Instagram ──────────────────────────────────────
function Publicacion({ estudio, pieza }: { estudio: Estudio; pieza: Pieza }) {
  const [indice, setIndice] = useState(0);
  const [completo, setCompleto] = useState(false);
  const total = pieza.formato === "reel" ? 1 : cantidadDePlacas(pieza);
  const usuario = estudio.usuario || estudio.slug;
  const video = pieza.contenido.videoListo;
  const texto = [pieza.contenido.texto, pieza.contenido.hashtags.join(" ")].filter(Boolean).join("\n\n");
  const largo = texto.length > 130;

  return (
    <article className="pb-6">
      <header className="flex items-center gap-2.5 px-3.5 py-2.5">
        <Avatar estudio={estudio} tam={34} />
        <span className="flex-1 text-[14px] font-semibold">{usuario}</span>
        <span className="text-[20px] leading-none tracking-widest" style={{ color: SUAVE }} aria-hidden>
          ···
        </span>
      </header>

      <div className="relative" style={{ height: 550 }}>
        {pieza.formato === "reel" ? (
          video ? (
            <video src={video} className="size-full object-cover" autoPlay muted loop playsInline controls />
          ) : (
            <Cuadro estudio={estudio} pieza={pieza} />
          )
        ) : (
          <div
            className="flex size-full snap-x snap-mandatory overflow-x-auto overscroll-x-contain sin-barra"
            onScroll={(e) => setIndice(Math.round(e.currentTarget.scrollLeft / ANCHO))}
          >
            {Array.from({ length: total }, (_, i) => (
              <div key={i} className="w-full shrink-0 snap-center" style={{ width: ANCHO }}>
                <Placa estudio={estudio} pieza={pieza} indice={i} />
              </div>
            ))}
          </div>
        )}
        {total > 1 && (
          <span className="absolute right-3 top-3 rounded-full bg-black/65 px-2.5 py-1 text-[12px] font-semibold text-white">
            {indice + 1}/{total}
          </span>
        )}
      </div>

      <div className="flex items-center gap-4 px-3.5 pt-3">
        <IcoCorazon />
        <IcoComentario />
        <IcoEnviar />
        {total > 1 && (
          <span className="mx-auto flex items-center gap-1" aria-hidden>
            {Array.from({ length: total }, (_, i) => (
              <span key={i} className="size-[6px] rounded-full" style={{ background: i === indice ? "#fff" : "rgba(255,255,255,.3)" }} />
            ))}
          </span>
        )}
        <span className={total > 1 ? "" : "ml-auto"}>
          <IcoGuardar />
        </span>
      </div>

      <div className="px-3.5 pt-2.5 text-[14px] leading-[19px]">
        {texto && (
          <p className={`whitespace-pre-line ${completo ? "" : "line-clamp-3"}`}>
            <span className="font-semibold">{usuario}</span> <ConEnlaces texto={texto} />
          </p>
        )}
        {largo && !completo && (
          <button type="button" onClick={() => setCompleto(true)} className="mt-0.5 text-[14px]" style={{ color: SUAVE }}>
            más
          </button>
        )}
        <p className="mt-2 text-[11px] uppercase tracking-wide" style={{ color: SUAVE }}>
          {pieza.estado === "publicada" ? diaYMes(pieza.fecha) : `Se publica el ${diaYMes(pieza.fecha)}, ${pieza.hora} h`}
        </p>
      </div>
    </article>
  );
}

// ── El teléfono ────────────────────────────────────────────────────────────────────────────────
export function TelefonoPerfil({
  estudio,
  publicaciones,
  destacadas,
  publico = false,
}: {
  estudio: Estudio;
  // Las publicaciones del feed (posts, carruseles y reels), de la más nueva a la más vieja.
  publicaciones: Pieza[];
  destacadas: Pieza[];
  publico?: boolean;
}) {
  const marco = useRef<HTMLDivElement>(null);
  const [escala, setEscala] = useState(0);
  const [pestana, setPestana] = useState<"grilla" | "reels">("grilla");
  const [abierta, setAbierta] = useState<{ lista: Pieza[]; desde: number } | null>(null);
  const [bioCompleta, setBioCompleta] = useState(false);
  const visor = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = marco.current;
    if (!el) return;
    const observador = new ResizeObserver(([entrada]) => setEscala(entrada.contentRect.width / ANCHO));
    observador.observe(el);
    return () => observador.disconnect();
  }, []);

  useEffect(() => {
    if (!abierta) return;
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && setAbierta(null);
    document.addEventListener("keydown", tecla);
    return () => document.removeEventListener("keydown", tecla);
  }, [abierta]);

  // Al abrir una publicación, el visor arranca arriba.
  useEffect(() => {
    visor.current?.scrollTo({ top: 0 });
  }, [abierta]);

  const usuario = estudio.usuario || estudio.slug;
  const reels = publicaciones.filter((p) => p.formato === "reel");
  const lista = pestana === "reels" ? reels : publicaciones;
  const web = estudio.contacto?.web?.replace(/^https?:\/\//, "").replace(/\/$/, "");
  const bio = estudio.descripcion?.trim() ?? "";
  const bioLarga = bio.length > 120;

  function abrir(i: number) {
    setAbierta({ lista: lista.slice(i), desde: i });
  }

  return (
    <div
      className="mx-auto"
      // El teléfono nunca pasa del 82 % del alto de la ventana (ni de 430 px de ancho): entra entero y deja márgenes para
      // seguir bajando por la página con el dedo.
      style={{ width: "min(100%, 430px, calc((min(82dvh, 900px) - 24px) * 0.4603 + 24px))" }}
    >
      <div
        role="group"
        aria-label={`Vista previa del perfil de Instagram de ${usuario}, en un iPhone`}
        className="relative p-[0.7%] shadow-[0_30px_60px_-20px_rgba(0,0,0,.55)]"
        style={{ borderRadius: "13.5% / 6.2%", background: "linear-gradient(160deg,#d9dadd 0%,#8d9097 28%,#c4c6cb 52%,#7d8087 78%,#b9bbc0 100%)" }}
      >
        {/* Botones laterales */}
        <span aria-hidden className="absolute -left-[1.3%] top-[14%] h-[3.6%] w-[1.3%] rounded-l-sm bg-[#8d9097]" />
        <span aria-hidden className="absolute -left-[1.3%] top-[20.5%] h-[6.5%] w-[1.3%] rounded-l-sm bg-[#8d9097]" />
        <span aria-hidden className="absolute -left-[1.3%] top-[28.5%] h-[6.5%] w-[1.3%] rounded-l-sm bg-[#8d9097]" />
        <span aria-hidden className="absolute -right-[1.3%] top-[24%] h-[10.5%] w-[1.3%] rounded-r-sm bg-[#8d9097]" />

        <div className="bg-black p-[2.4%]" style={{ borderRadius: "13% / 6%" }}>
          <div ref={marco} className="relative w-full overflow-hidden" style={{ aspectRatio: `${ANCHO} / ${ALTO}`, borderRadius: "11.5% / 5.3%", background: FONDO }}>
            {/* Pantalla a medida real, achicada */}
            <div
              className="absolute left-0 top-0 text-white"
              style={{
                width: ANCHO,
                height: ALTO,
                transform: `scale(${escala})`,
                transformOrigin: "top left",
                visibility: escala ? "visible" : "hidden",
                background: FONDO,
                fontFamily: '-apple-system, "SF Pro Text", "Inter Variable", system-ui, sans-serif',
              }}
            >
              <BarraDeEstado />
              <span aria-hidden className="absolute left-1/2 top-[11px] z-40 h-[37px] w-[126px] -translate-x-1/2 rounded-full bg-black" />

              {/* Encabezado */}
              <div className="absolute inset-x-0 z-20 flex h-[46px] items-center justify-between px-4" style={{ top: 54, background: FONDO }}>
                {abierta ? (
                  <button type="button" onClick={() => setAbierta(null)} className="flex items-center gap-2 text-[17px] font-bold" aria-label="Volver al perfil">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <path d="M15 5l-7 7 7 7" />
                    </svg>
                    {pestana === "reels" ? "Reels" : "Publicaciones"}
                  </button>
                ) : (
                  <>
                    <span className="flex items-center gap-1.5 text-[21px] font-bold tracking-tight">
                      {usuario}
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                        <path d="M6 9.5l6 6 6-6" />
                      </svg>
                    </span>
                    <span className="flex items-center gap-5" aria-hidden>
                      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                        <rect x="3.5" y="3.5" width="17" height="17" rx="4.5" />
                        <path d="M12 8v8M8 12h8" />
                      </svg>
                      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
                        <path d="M4 7h16M4 12h16M4 17h16" />
                      </svg>
                    </span>
                  </>
                )}
              </div>

              {/* Zona que se desplaza */}
              <div
                className="absolute inset-x-0 overflow-y-auto overscroll-contain sin-barra"
                style={{ top: ARRIBA, bottom: ABAJO, WebkitOverflowScrolling: "touch" }}
              >
                <div className="px-4 pt-3">
                  <div className="flex items-center gap-7">
                    <Avatar estudio={estudio} tam={88} />
                    <dl className="flex flex-1 justify-around text-center">
                      {[
                        [String(publicaciones.length), publicaciones.length === 1 ? "publicación" : "publicaciones"],
                        ["—", "seguidores"],
                        ["—", "seguidos"],
                      ].map(([n, t]) => (
                        <div key={t}>
                          <dd className="text-[18px] font-bold leading-tight">{n}</dd>
                          <dt className="text-[14px] leading-tight">{t}</dt>
                        </div>
                      ))}
                    </dl>
                  </div>

                  <div className="mt-3 text-[14px] leading-[19px]">
                    <p className="font-semibold">{estudio.nombre}</p>
                    {estudio.rubro && (
                      <p style={{ color: SUAVE }}>{estudio.rubro}</p>
                    )}
                    {estudio.bajada && <p>{estudio.bajada}</p>}
                    {bio && (
                      <p className="whitespace-pre-line">
                        {bioCompleta || !bioLarga ? bio : `${bio.slice(0, 120).trimEnd()}… `}
                        {bioLarga && !bioCompleta && (
                          <button type="button" onClick={() => setBioCompleta(true)} style={{ color: SUAVE }}>
                            más
                          </button>
                        )}
                      </p>
                    )}
                    {web && (
                      <p className="mt-0.5 flex items-center gap-1.5 font-semibold" style={{ color: ENLACE }}>
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                          <path d="M10 14a4.2 4.2 0 006 0l3-3a4.2 4.2 0 00-6-6l-1 1M14 10a4.2 4.2 0 00-6 0l-3 3a4.2 4.2 0 006 6l1-1" />
                        </svg>
                        {web}
                      </p>
                    )}
                  </div>

                  <div className="mt-3.5 flex gap-2 text-[14px] font-semibold">
                    {(publico ? ["Seguir", "Mensaje"] : ["Editar perfil", "Compartir perfil"]).map((t, i) => (
                      <span
                        key={t}
                        className="flex h-[34px] flex-1 items-center justify-center rounded-lg"
                        style={{ background: publico && i === 0 ? "#4a5df9" : TARJETA }}
                      >
                        {t}
                      </span>
                    ))}
                  </div>

                  {destacadas.length > 0 && (
                    <ul className="sin-barra -mx-4 mt-4 flex gap-4 overflow-x-auto px-4 pb-1" aria-label="Historias destacadas">
                      {destacadas.map((d) => (
                        <li key={d.id} className="flex w-[70px] shrink-0 flex-col items-center gap-1.5">
                          <span className="block size-[68px] overflow-hidden rounded-full p-[3px]" style={{ border: "1.5px solid rgba(255,255,255,.28)" }}>
                            <span className="block size-full overflow-hidden rounded-full">
                              <Cuadro estudio={estudio} pieza={d} />
                            </span>
                          </span>
                          <span className="w-full truncate text-center text-[12px]">{d.tema}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {/* Pestañas */}
                <div role="tablist" aria-label="Contenido del perfil" className="mt-3 grid grid-cols-2 border-b" style={{ borderColor: "rgba(255,255,255,.12)" }}>
                  {(
                    [
                      ["grilla", "Publicaciones", <IcoGrilla key="g" />],
                      ["reels", "Reels", <IcoReels key="r" />],
                    ] as const
                  ).map(([id, nombre, icono]) => (
                    <button
                      key={id}
                      type="button"
                      role="tab"
                      aria-selected={pestana === id}
                      aria-label={nombre}
                      onClick={() => setPestana(id)}
                      className="flex h-[46px] items-center justify-center border-b-[1.5px]"
                      style={{ borderColor: pestana === id ? "#fff" : "transparent", color: pestana === id ? "#fff" : SUAVE }}
                    >
                      {icono}
                    </button>
                  ))}
                </div>

                {lista.length === 0 ? (
                  <p className="px-8 py-14 text-center text-[14px]" style={{ color: SUAVE }}>
                    {pestana === "reels" ? "Todavía no hay reels en el plan." : "Todavía no hay publicaciones en el plan."}
                  </p>
                ) : (
                  <ul className="grid grid-cols-3 gap-[2px] pt-[2px]">
                    {lista.map((p, i) => (
                      <li key={p.id} className="relative overflow-hidden" style={{ aspectRatio: pestana === "reels" ? "9 / 16" : "4 / 5", background: TARJETA }}>
                        <button type="button" onClick={() => abrir(i)} className="absolute inset-0" aria-label={`Ver ${p.tema}`}>
                          <Cuadro estudio={estudio} pieza={p} />
                        </button>
                        {(p.formato === "carrusel" || p.formato === "reel") && (
                          <span className="pointer-events-none absolute right-1.5 top-1.5 text-white drop-shadow">
                            {p.formato === "reel" ? (
                              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                                <path d="M7 4.5l13 7.5-13 7.5z" />
                              </svg>
                            ) : (
                              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                                <path d="M8 3h11a2 2 0 012 2v11h-2V5H8V3zM5 6h11a2 2 0 012 2v11a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2z" />
                              </svg>
                            )}
                          </span>
                        )}
                        {p.estado !== "publicada" && (
                          <span className="pointer-events-none absolute bottom-1.5 left-1.5 rounded-full bg-black/70 px-2 py-0.5 text-[11px] font-semibold text-white">
                            {diaYMes(p.fecha).replace(" de ", " ").slice(0, 7)}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Publicación abierta */}
              {abierta && (
                <div ref={visor} className="absolute inset-x-0 z-10 overflow-y-auto overscroll-contain sin-barra" style={{ top: ARRIBA, bottom: ABAJO, background: FONDO }}>
                  {abierta.lista.map((p) => (
                    <Publicacion key={p.id} estudio={estudio} pieza={p} />
                  ))}
                </div>
              )}

              {/* Barra de pestañas de Instagram */}
              <nav
                aria-hidden
                className="absolute inset-x-0 bottom-0 z-20 flex items-start justify-around border-t pt-3.5"
                style={{ height: ABAJO, background: FONDO, borderColor: "rgba(255,255,255,.12)" }}
              >
                <IcoInicio />
                <IcoReels />
                <IcoEnviar />
                <IcoBuscar />
                <span className="grid size-[26px] place-items-center rounded-full" style={{ border: "1.5px solid #fff", padding: 1.5 }}>
                  <span className="grid size-full place-items-center overflow-hidden rounded-full" style={{ background: estudio.colores.primario }}>
                    <LogoEstudio estudio={estudio} alto={14} soloSimbolo color={estudio.colores.fondo} />
                  </span>
                </span>
              </nav>
              <span aria-hidden className="absolute bottom-[8px] left-1/2 z-30 h-[5px] w-[140px] -translate-x-1/2 rounded-full bg-white" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
