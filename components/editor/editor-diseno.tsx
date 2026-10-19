"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Miniatura } from "@/components/piezas/miniatura";
import { useEstudio } from "@/components/proveedor-datos";
import { Boton, Icono } from "@/components/ui";
import {
  aplicarEdicion,
  coloresDePaleta,
  crearBorrador,
  esLaOriginal,
  legibilidad,
  mismoBorrador,
  op,
  opsAlineacion,
  opsZona,
  paraGuardar,
  rangoDelFondo,
  ROLES_COLOR,
  volverALaOriginal,
  LARGO_ETIQUETA,
  type Borrador,
} from "@/lib/diseno/editor";
import type { NombreElemento } from "@/lib/diseno/esquema";
import { crearHistorial, deshacer, puedeDeshacer, puedeRehacer, registrar, rehacer, type Historial } from "@/lib/diseno/historial";
import { disenoDe } from "@/lib/diseno/por-defecto";
import { zonaActual, ZONAS, type ZonaBloque } from "@/lib/diseno/zonas";
import { FACTOR_MEDICION, medirImagen, rasterizar, type Pixeles } from "@/lib/fondos/diseno";
import { lienzoDe, svgDeFondo } from "@/lib/fondos/registro";
import type { Pieza } from "@/lib/tipos";
import { CampoTexto, Deslizador, FOCO, Interruptor, Opciones, Seccion } from "./controles";

const NOMBRE_ZONA: Record<ZonaBloque, string> = { arriba: "Arriba", centro: "Centro", abajo: "Abajo" };

// Qué elementos se pueden mostrar u ocultar en la portada, según el formato.
const VISIBLES: Record<"post" | "carrusel" | "vertical", { el: NombreElemento; nombre: string }[]> = {
  post: [
    { el: "logo", nombre: "Logo" },
    { el: "area", nombre: "Etiqueta" },
    { el: "titulo", nombre: "Título" },
    { el: "bajada", nombre: "Bajada" },
    { el: "puntos", nombre: "Puntos" },
    { el: "cierre", nombre: "Llamado a la acción" },
  ],
  carrusel: [
    { el: "logo", nombre: "Logo" },
    { el: "area", nombre: "Etiqueta" },
    { el: "titulo", nombre: "Título" },
    { el: "bajada", nombre: "Bajada" },
  ],
  vertical: [
    { el: "logo", nombre: "Logo" },
    { el: "area", nombre: "Etiqueta" },
    { el: "titulo", nombre: "Título" },
    { el: "bajada", nombre: "Bajada" },
  ],
};

type Medicion = "no hace falta" | "midiendo" | "lista" | "falló";

// Editor manual de la pieza: la pieza en vivo y los controles al costado (abajo en el celular).
// Todo cambio pasa por los mismos patches validados que "¿Querés cambiar algo?" (lib/diseno/editor.ts).
export function EditorDiseno({ pieza, onCerrar }: { pieza: Pieza; onCerrar(): void }) {
  const { estudio, guardarPieza } = useEstudio();
  if (!estudio) return null;
  return <Editor key={pieza.id} pieza={pieza} estudio={estudio} guardar={guardarPieza} onCerrar={onCerrar} />;
}

function Editor({
  pieza,
  estudio,
  guardar,
  onCerrar,
}: {
  pieza: Pieza;
  estudio: NonNullable<ReturnType<typeof useEstudio>["estudio"]>;
  guardar: ReturnType<typeof useEstudio>["guardarPieza"];
  onCerrar(): void;
}) {
  const [inicial] = useState<Borrador>(() => crearBorrador(pieza, disenoDe(pieza, estudio)));
  const [historial, setHistorial] = useState<Historial<Borrador>>(() => crearHistorial(inicial));
  // Sube cuando un texto cambia desde afuera (deshacer, rehacer, volver a la original).
  const [version, setVersion] = useState(0);
  const [lamina, setLamina] = useState(0);
  const [aviso, setAviso] = useState("");
  const [saliendo, setSaliendo] = useState(false);
  const [pixeles, setPixeles] = useState<Pixeles | null>(null);
  const [fallo, setFallo] = useState(false);
  const ventana = useRef<HTMLDivElement>(null);

  const b = historial.presente;
  const diseno = b.contenido.diseno;
  const esVertical = pieza.formato === "historia" || pieza.formato === "reel";
  const total = pieza.formato === "carrusel" ? b.contenido.puntos.length + 2 : 1;
  const esPortada = lamina === 0;
  const hayCambios = !mismoBorrador(b, inicial);

  // El editor no cambia el fondo, así que se mide una sola vez al abrir (para validar el contraste).
  const fondo = diseno.fondo;
  const medicion: Medicion = fondo.tipo === "clasico" ? "no hace falta" : pixeles ? "lista" : fallo ? "falló" : "midiendo";
  useEffect(() => {
    let vigente = true;
    const medir = async (): Promise<Pixeles | null> => {
      if (fondo.tipo === "codigo") {
        const lienzo = lienzoDe(pieza.formato);
        const svg = svgDeFondo(fondo, estudio, lienzo, "medir");
        if (!svg) return null;
        return rasterizar(svg, Math.round(lienzo.ancho * FACTOR_MEDICION), Math.round(lienzo.alto * FACTOR_MEDICION)).catch(() => null);
      }
      if (fondo.tipo === "foto" || fondo.tipo === "ia") return medirImagen(fondo.src, pieza.formato);
      return null;
    };
    if (fondo.tipo === "clasico") return;
    void medir().then((px) => {
      if (!vigente) return;
      if (px) setPixeles(px);
      else setFallo(true);
    });
    return () => {
      vigente = false;
    };
    // El fondo no cambia dentro del editor.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ctx = useMemo(() => ({ estudio, formato: pieza.formato, pixeles }), [estudio, pieza.formato, pixeles]);

  const cambiar = useCallback(
    (ops: Parameters<typeof aplicarEdicion>[1], clave?: string) => {
      const r = aplicarEdicion(b, ops, ctx);
      if (!r.ok) {
        setAviso(r.motivo);
        return false;
      }
      setAviso(r.avisos[0] ?? "");
      setHistorial((h) => registrar(h, r.borrador, clave));
      return true;
    },
    [b, ctx],
  );

  const atras = useCallback(() => {
    setHistorial((h) => deshacer(h));
    setVersion((v) => v + 1);
    setAviso("");
  }, []);
  const adelante = useCallback(() => {
    setHistorial((h) => rehacer(h));
    setVersion((v) => v + 1);
    setAviso("");
  }, []);
  function original() {
    setHistorial((h) => registrar(h, volverALaOriginal(h.presente, inicial)));
    setVersion((v) => v + 1);
    setAviso("Volvió a la original. Si no te gusta, podés deshacerlo.");
  }
  const intentarSalir = useCallback(() => {
    if (hayCambios) setSaliendo(true);
    else onCerrar();
  }, [hayCambios, onCerrar]);
  function guardarCambios() {
    const final = paraGuardar(b, inicial);
    guardar({ ...pieza, area: final.area, contenido: final.contenido }, "editada", "Diseño editado a mano");
    onCerrar();
  }

  // Teclado: Ctrl/Cmd+Z deshace, Ctrl/Cmd+Shift+Z (o Ctrl+Y) rehace, Escape sale, Tab queda dentro de la ventana.
  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      const tecla = e.key.toLowerCase();
      if (mod && tecla === "z") {
        e.preventDefault();
        if (e.shiftKey) adelante();
        else atras();
      } else if (mod && tecla === "y") {
        e.preventDefault();
        adelante();
      } else if (e.key === "Escape") {
        e.preventDefault();
        if (saliendo) setSaliendo(false);
        else intentarSalir();
      } else if (e.key === "Tab" && ventana.current) {
        const foco = [...ventana.current.querySelectorAll<HTMLElement>('button, input, textarea, [href], [tabindex]:not([tabindex="-1"])')].filter(
          (x) => !x.hasAttribute("disabled") && x.offsetParent !== null,
        );
        if (foco.length === 0) return;
        const [primero, ultimo] = [foco[0], foco[foco.length - 1]];
        if (e.shiftKey && (document.activeElement === primero || document.activeElement === ventana.current)) {
          e.preventDefault();
          ultimo.focus();
        } else if (!e.shiftKey && document.activeElement === ultimo) {
          e.preventDefault();
          primero.focus();
        }
      }
    };
    document.addEventListener("keydown", alTeclear);
    return () => document.removeEventListener("keydown", alTeclear);
  }, [atras, adelante, intentarSalir, saliendo]);

  useEffect(() => {
    const previo = document.activeElement as HTMLElement | null;
    ventana.current?.focus();
    return () => previo?.focus?.();
  }, []);

  const piezaVista: Pieza = { ...pieza, area: b.area, contenido: b.contenido };
  const grupo = esVertical ? "vertical" : pieza.formato === "carrusel" ? "carrusel" : "post";
  const rango = rangoDelFondo(diseno, estudio, pieza.formato, pixeles);
  const paletaMarca = coloresDePaleta(estudio);
  const tamanoTitulo = diseno.elementos.titulo.tamano;
  const alineacion = diseno.elementos.titulo.alineacion;
  const nombreLamina = (i: number) => (i === 0 ? "Portada" : i === total - 1 ? "Cierre" : `Lámina ${i + 1}`);
  const ultima = pieza.formato === "carrusel" && lamina === total - 1;
  const lienzo = esVertical ? { ancho: 9, alto: 16 } : { ancho: 4, alto: 5 };

  return (
    <div className="fixed inset-0 z-[60] flex items-stretch justify-center bg-black/50 md:p-6">
      <div
        ref={ventana}
        role="dialog"
        aria-modal="true"
        aria-label={`Editar diseño de ${pieza.tema}`}
        tabIndex={-1}
        className="relative flex h-full w-full max-w-6xl flex-col overflow-hidden bg-fondo outline-none md:rounded-3xl md:shadow-2xl"
      >
        <header className="flex flex-wrap items-center gap-2 border-b border-linea bg-panel px-4 py-3">
          <h2 className="mr-auto min-w-0 truncate text-base font-semibold">Editar diseño</h2>
          <Boton variante="sutil" onClick={atras} disabled={!puedeDeshacer(historial)} aria-label="Deshacer" title="Deshacer (Ctrl+Z)" className={`min-h-11 px-3 ${FOCO}`}>
            <Icono nombre="rehacer" className="size-4 -scale-x-100" />
            <span className="hidden sm:inline">Deshacer</span>
          </Boton>
          <Boton variante="sutil" onClick={adelante} disabled={!puedeRehacer(historial)} aria-label="Rehacer" title="Rehacer (Ctrl+Shift+Z)" className={`min-h-11 px-3 ${FOCO}`}>
            <Icono nombre="rehacer" className="size-4" />
            <span className="hidden sm:inline">Rehacer</span>
          </Boton>
          <Boton onClick={intentarSalir} className={`min-h-11 ${FOCO}`}>
            Cancelar
          </Boton>
          <Boton variante="primario" onClick={guardarCambios} disabled={!hayCambios} className={`min-h-11 ${FOCO}`}>
            Guardar
          </Boton>
        </header>

        <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,42dvh)_minmax(0,1fr)] md:grid-cols-[minmax(0,1fr)_400px] md:grid-rows-1">
          <div className="flex min-h-0 flex-col items-center justify-center gap-3 bg-realce p-3 md:p-6">
            <div className="flex min-h-0 w-full flex-1 items-center justify-center">
              <div
                className="max-h-full max-w-full overflow-hidden rounded-xl shadow-lg"
                style={{ aspectRatio: `${lienzo.ancho} / ${lienzo.alto}`, height: "100%" }}
              >
                <Miniatura estudio={estudio} pieza={piezaVista} lamina={lamina} />
              </div>
            </div>
            {total > 1 && (
              <div className="flex items-center gap-2" role="group" aria-label="Láminas del carrusel">
                <Boton variante="sutil" className={`min-h-11 px-3 ${FOCO}`} disabled={lamina === 0} onClick={() => setLamina(lamina - 1)} aria-label="Lámina anterior">
                  <Icono nombre="flecha" className="size-4 -scale-x-100" />
                </Boton>
                <span className="min-w-28 text-center text-sm font-medium" aria-live="polite">
                  {nombreLamina(lamina)} · {lamina + 1} de {total}
                </span>
                <Boton variante="sutil" className={`min-h-11 px-3 ${FOCO}`} disabled={lamina === total - 1} onClick={() => setLamina(lamina + 1)} aria-label="Lámina siguiente">
                  <Icono nombre="flecha" className="size-4" />
                </Boton>
              </div>
            )}
          </div>

          <div className="min-h-0 overflow-y-auto border-t border-linea bg-panel p-4 md:border-l md:border-t-0 md:p-5">
            <p role="status" aria-live="polite" className="mb-4 min-h-5 rounded-xl text-sm text-suave empty:hidden">
              {aviso}
            </p>

            <Seccion titulo="Textos" ayuda={total > 1 && !esPortada ? `Estás en la ${nombreLamina(lamina).toLowerCase()}.` : undefined}>
              {pieza.formato === "carrusel" && !esPortada && !ultima ? (
                <>
                  <CampoTexto
                    etiqueta="Título del punto"
                    valor={b.contenido.puntos[lamina - 1]?.titulo ?? ""}
                    version={version}
                    maximo={120}
                    alCambiar={(t) => cambiar([op(`puntos.${lamina - 1}.titulo`, t)], `puntos.${lamina - 1}.titulo`)}
                  />
                  <CampoTexto
                    etiqueta="Texto del punto (opcional)"
                    valor={b.contenido.puntos[lamina - 1]?.texto ?? ""}
                    version={version}
                    maximo={300}
                    largo
                    alCambiar={(t) => cambiar([op(`puntos.${lamina - 1}.texto`, t)], `puntos.${lamina - 1}.texto`)}
                  />
                </>
              ) : (
                <>
                  {!ultima && (
                    <>
                      <CampoTexto etiqueta="Título" valor={b.contenido.titulo} version={version} maximo={90} alCambiar={(t) => cambiar([op("titulo", t)], "titulo")} />
                      <CampoTexto etiqueta="Bajada" valor={b.contenido.bajada} version={version} maximo={140} largo alCambiar={(t) => cambiar([op("bajada", t)], "bajada")} />
                      <CampoTexto etiqueta="Etiqueta" valor={b.area} version={version} maximo={LARGO_ETIQUETA} alCambiar={(t) => cambiar([op("area", t)], "area")} />
                    </>
                  )}
                  {(pieza.formato !== "carrusel" || ultima) && (
                    <CampoTexto
                      etiqueta="Llamado a la acción"
                      valor={b.contenido.cierre}
                      version={version}
                      maximo={140}
                      ayuda={pieza.formato === "post" ? "Va al pie de la placa." : undefined}
                      alCambiar={(t) => cambiar([op("cierre", t)], "cierre")}
                    />
                  )}
                </>
              )}
            </Seccion>

            {esPortada ? (
              <>
                <Seccion titulo="Ubicación del texto" ayuda="Se aplica a la portada.">
                  <Opciones
                    etiqueta="Altura del bloque"
                    opciones={ZONAS.map((z) => ({ valor: z, nombre: NOMBRE_ZONA[z] }))}
                    valor={zonaActual(diseno, esVertical)}
                    alElegir={(z) => cambiar(opsZona(z))}
                  />
                  <Opciones
                    etiqueta="Alineación"
                    opciones={[
                      { valor: "izquierda", nombre: "Izquierda" },
                      { valor: "centro", nombre: "Centro" },
                      { valor: "derecha", nombre: "Derecha" },
                    ]}
                    valor={alineacion}
                    alElegir={(a) => cambiar(opsAlineacion(a))}
                  />
                </Seccion>

                <Seccion titulo="Qué se ve en la portada">
                  {VISIBLES[grupo].map(({ el, nombre }) => (
                    <Interruptor key={el} etiqueta={nombre} activo={diseno.elementos[el].visible} alCambiar={(v) => cambiar([op(`elementos.${el}.visible`, v)])} />
                  ))}
                  <Interruptor etiqueta="@usuario" activo={diseno.usuarioVisible !== false} alCambiar={(v) => cambiar([op("usuarioVisible", v)])} />
                </Seccion>
              </>
            ) : (
              <p className="mb-5 rounded-xl bg-realce px-3.5 py-3 text-sm text-suave">La ubicación y lo que se ve se eligen en la portada.</p>
            )}

            <Seccion titulo="Tamaño del título">
              <Deslizador
                etiqueta="Tamaño"
                valor={tamanoTitulo}
                minimo={0.7}
                maximo={1.4}
                paso={0.05}
                texto={`${Math.round(tamanoTitulo * 100)} %`}
                alCambiar={(v) => cambiar([op("elementos.titulo.tamano", v)], "titulo.tamano")}
              />
            </Seccion>

            <Seccion titulo="Colores" ayuda="Solo los de tu marca, y únicamente los que se leen sobre este fondo.">
              {medicion === "midiendo" && <p className="text-xs text-suave">Midiendo el fondo para cuidar que se lea…</p>}
              {medicion === "falló" && <p className="text-xs text-suave">No pudimos medir el fondo, así que los colores quedan como están.</p>}
              {ROLES_COLOR.map(({ rol, nombre, ayuda }) => (
                <div key={rol} role="group" aria-label={nombre}>
                  <span className="block text-xs text-suave">
                    {nombre} <span className="opacity-80">· {ayuda}</span>
                  </span>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <button
                      type="button"
                      aria-pressed={!diseno.colores[rol]}
                      onClick={() => cambiar([op(`colores.${rol}`, null)])}
                      className={`min-h-11 rounded-xl border px-3 text-sm font-medium ${FOCO} ${!diseno.colores[rol] ? "border-tinta bg-realce ring-2 ring-tinta/30" : "border-linea hover:bg-realce"}`}
                    >
                      Automático
                    </button>
                    {paletaMarca.map((c) => {
                      const l = rango ? legibilidad(c.hex, rol, rango, diseno.oscurecer) : null;
                      const sinMedir = !rango;
                      const noSirve = sinMedir || (l ? !l.ok : false);
                      const elegido = diseno.colores[rol]?.toUpperCase() === c.hex;
                      return (
                        <button
                          key={c.hex}
                          type="button"
                          aria-pressed={elegido}
                          aria-disabled={noSirve}
                          aria-label={`${c.nombre} ${c.hex}${noSirve ? ", no se lee sobre este fondo" : ""}`}
                          title={noSirve ? "No se lee bien sobre este fondo" : c.nombre}
                          onClick={() => cambiar([op(`colores.${rol}`, c.hex)])}
                          className={`relative grid size-11 place-items-center rounded-xl border ${FOCO} ${elegido ? "border-tinta ring-2 ring-tinta/40" : "border-linea"} ${noSirve ? "opacity-40" : ""}`}
                          style={{ background: c.hex }}
                        >
                          {noSirve && <span aria-hidden className="h-0.5 w-8 -rotate-45 bg-red-600" />}
                          {elegido && !noSirve && <span aria-hidden className="size-2 rounded-full bg-white mix-blend-difference" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </Seccion>

            <Seccion titulo="Oscurecido del fondo" ayuda="Una capa oscura detrás del texto, para que se lea mejor sobre fotos.">
              <Deslizador
                etiqueta="Nivel"
                valor={diseno.oscurecer}
                minimo={0}
                maximo={0.9}
                paso={0.05}
                texto={`${Math.round(diseno.oscurecer * 100)} %`}
                alCambiar={(v) => cambiar([op("oscurecer", v)], "oscurecer")}
              />
            </Seccion>

            <Seccion titulo="Volver atrás">
              <Boton onClick={original} disabled={esLaOriginal(b, inicial)} className={`w-full min-h-11 ${FOCO}`}>
                Volver a la original
              </Boton>
              <p className="text-xs text-suave">Deja la pieza como se armó, sin tus cambios de textos ni de diseño. Podés deshacerlo.</p>
            </Seccion>
          </div>
        </div>

        {saliendo && (
          <div className="absolute inset-0 z-10 grid place-items-center bg-black/40 p-4">
            <div role="alertdialog" aria-modal="true" aria-label="Salir sin guardar" className="w-full max-w-sm rounded-2xl bg-panel p-5 shadow-2xl">
              <p className="text-sm font-semibold">¿Salir sin guardar?</p>
              <p className="mt-1 text-sm text-suave">Tenés cambios que todavía no guardaste. Si salís ahora, se pierden.</p>
              <div className="mt-4 flex gap-2">
                <Boton autoFocus onClick={() => setSaliendo(false)} className={`min-h-11 flex-1 ${FOCO}`}>
                  Seguir editando
                </Boton>
                <Boton variante="primario" onClick={onCerrar} className={`min-h-11 flex-1 ${FOCO}`}>
                  Salir sin guardar
                </Boton>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
