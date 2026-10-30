"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Confirmacion } from "@/components/confirmacion";
import { Cumplimiento } from "@/components/cumplimiento";
import { MarcoInstagram } from "@/components/instagram/marco";
import { Miniatura } from "@/components/piezas/miniatura";
import { useEstudio } from "@/components/proveedor-datos";
import { Boton, CAMPO, Icono, Tarjeta } from "@/components/ui";
import { revisar } from "@/lib/cumplimiento";
import { fechaCorta } from "@/lib/fechas";
import { imagenParaGuia } from "@/lib/fotos";
import { consultarIA, conversarCon, pedirAjuste } from "@/lib/ia/cliente";
import { aplicarPatchMedido, contenidoConFondoIA } from "@/lib/fondos/diseno";
import { crearFondoIA } from "@/lib/medios";
import { MAX_IMAGENES_GUIA, type Borrador, type Mensaje, type Origen } from "@/lib/ia/tipos";
import { aprenderDelPedido } from "@/lib/ia/pautas";
import { memoriaDe, sobreElMismoTema } from "@/lib/memoria";
import { guionDe, horarioSugerido } from "@/lib/piezas";
import { FORMATOS, PLANES, type Pieza } from "@/lib/tipos";

interface Burbuja extends Mensaje {
  sugerencias?: string[];
  // El asistente entregó una pieza nueva o modificada en este mensaje.
  conPieza?: boolean;
}

const NOTA_ORIGEN: Partial<Record<Origen, string>> = {
  ejemplo: "Texto de ejemplo prearmado para este tema.",
  generico: "Texto de ejemplo general. Con la IA conectada se redacta a medida.",
};

export const CORRECCIONES = ["Hacelo más corto", "Sacá el logo", "Logo al centro", "Cambiá el fondo", "Título más grande", "Rehacela entera"];

// Asistente para corregir una pieza conversando (vive dentro de Aprobación). Al guardar, la pieza vuelve a "Para revisar"
// como un cambio pedido, así siguen andando las métricas y lo que Posty aprende de los pedidos.
export function Asistente({
  editando,
  textoInicial = "",
  alGuardar,
  alCerrar,
  alCambiarSucio,
}: {
  editando: Pieza;
  textoInicial?: string;
  alGuardar(id: string): void;
  alCerrar(): void;
  alCambiarSucio?(sucio: boolean): void; // hay pedidos sin guardar
}) {
  const { estudio, piezas, guardarPieza, guardarEstudio, real } = useEstudio();
  const marca = estudio!;
  const memoria = useMemo(() => memoriaDe(piezas, editando.id), [piezas, editando.id]);

  const saludo = (): Burbuja => ({
    rol: "asistente",
    texto: `Vamos a corregir “${editando.tema}” (${FORMATOS[editando.formato].toLowerCase()} del ${fechaCorta(editando.fecha)}). Decime qué querés cambiar: un texto, el logo (sacarlo, moverlo o achicarlo), el fondo, los colores o rehacerla entera.`,
    sugerencias: CORRECCIONES,
  });

  const [mensajes, setMensajes] = useState<Burbuja[]>(() => [saludo()]);
  const [borrador, setBorrador] = useState<Borrador | null>(() => ({
    tema: editando.tema,
    formato: editando.formato,
    area: editando.area,
    contenido: editando.contenido,
  }));
  const [origen, setOrigen] = useState<Origen | null>(null);
  const [texto, setTexto] = useState(textoInicial);
  const [pedidos, setPedidos] = useState<string[]>([]);
  // Versiones anteriores de la pieza en esta conversación, para «Deshacer el último cambio».
  const [anteriores, setAnteriores] = useState<Borrador[]>([]);
  const [saliendo, setSaliendo] = useState(false);
  const [adjuntas, setAdjuntas] = useState<string[]>([]);
  const [errorImagen, setErrorImagen] = useState("");
  const entradaImagen = useRef<HTMLInputElement>(null);
  const puedeGuiar = PLANES[marca.plan].fotosPropias;
  const [pensando, setPensando] = useState(false);
  const [fecha, setFecha] = useState(() => editando.fecha);
  const [horaElegida, setHoraElegida] = useState<string | null>(editando.hora ?? null);
  const [vista, setVista] = useState<"chat" | "pieza">("chat");
  const [ia, setIa] = useState<boolean | null>(null);
  const fin = useRef<HTMLDivElement>(null);

  useEffect(() => {
    consultarIA().then(setIa);
  }, []);

  useEffect(() => {
    fin.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [mensajes, pensando]);

  async function enviar(contenido: string) {
    const imagenes = puedeGuiar ? adjuntas : [];
    const limpio = contenido.trim() || (imagenes.length ? "Te paso estas imágenes para guiar la pieza." : "");
    if (!limpio || pensando) return;
    const charla: Burbuja[] = [...mensajes, { rol: "usuario", texto: limpio, imagenes: imagenes.length ? imagenes : undefined }];
    setMensajes(charla);
    setPedidos((p) => [...p, limpio]);
    alCambiarSucio?.(true);
    setTexto("");
    setAdjuntas([]);
    setErrorImagen("");
    setPensando(true);
    const responder = (texto: string, conPieza = false) => setMensajes([...charla, { rol: "asistente", texto, conPieza }]);
    try {
      // Primero, el asistente de cambios: textos puntuales, logo (sacarlo, moverlo, achicarlo), colores, fondo, capa oscura…
      // Con imágenes guía, o si piden rehacerla entera, la redacta de nuevo el asistente que escribe (más abajo).
      if (!imagenes.length && pieza) {
        const a = await pedirAjuste(marca, pieza, limpio).catch(() => ({ tipo: "rehacer" as const, mensaje: "" }));
        if (a.tipo === "patch") {
          const aplicado = await aplicarPatchMedido(pieza, marca, a.patch);
          if (!aplicado.ok) return responder("No pude aplicar ese cambio. ¿Me lo decís de otra forma?");
          setAnteriores((h) => [...h, borrador!]);
          setBorrador({ ...borrador!, contenido: aplicado.contenido });
          setOrigen(null);
          return responder([a.mensaje, ...aplicado.avisos].filter(Boolean).join(" "), true);
        }
        if (a.tipo === "aclaracion" || a.tipo === "error") return responder(a.mensaje);
        if (a.tipo === "fondoIA") {
          if (!real || !PLANES[marca.plan].fotosPropias) return responder("Los fondos creados con IA son del plan Imparable. Si querés, te cambio el fondo por uno de la biblioteca: decime qué estilo te gusta.");
          const f = await crearFondoIA(marca.id, pieza.id, pieza.formato, a.descripcion, { rubro: marca.rubro, colores: [marca.colores.primario, marca.colores.secundario, marca.colores.acento] });
          if (!f.ok) return responder(f.aviso || "No pude crear el fondo esta vez. Probá describirlo de otra forma.");
          const contenidoNuevo = await contenidoConFondoIA(pieza, marca, f.fondo);
          setAnteriores((h) => [...h, borrador!]);
          setBorrador({ ...borrador!, contenido: contenidoNuevo });
          return responder("Listo: creé un fondo nuevo para la portada. Mirá cómo queda.", true);
        }
        // a.tipo === "rehacer": sigue abajo.
      }
      const r = await conversarCon(
        marca,
        // Solo viajan las imágenes del último mensaje: las anteriores ya se tuvieron en cuenta.
        charla.map(({ rol, texto, imagenes }, i) => ({ rol, texto, ...(i === charla.length - 1 && imagenes ? { imagenes } : {}) })),
        borrador,
        memoria,
      );
      // Al rehacer el texto se conserva el diseño de la pieza (fondo, logo, colores, posiciones) y su foto.
      const nuevo = r.borrador && borrador
        ? { ...r.borrador, contenido: { ...r.borrador.contenido, ...(borrador.contenido.diseno ? { diseno: borrador.contenido.diseno } : {}), ...(borrador.contenido.imagen && !r.borrador.contenido.imagen ? { imagen: borrador.contenido.imagen } : {}) } }
        : r.borrador;
      const cambio = !!nuevo && JSON.stringify(nuevo) !== JSON.stringify(borrador);
      if (cambio && borrador) setAnteriores((h) => [...h, borrador]);
      setBorrador(nuevo);
      if (cambio) setOrigen(r.origen);
      setMensajes([...charla, { rol: "asistente", texto: r.texto, sugerencias: r.sugerencias, conPieza: cambio }]);
    } catch (e) {
      setMensajes([
        ...charla,
        { rol: "asistente", texto: e instanceof Error ? e.message : "Uy, algo falló. Probá de nuevo en un momento." },
      ]);
    } finally {
      setPensando(false);
    }
  }

  async function sumarImagenes(archivos: FileList | null) {
    if (!archivos?.length) return;
    setErrorImagen("");
    try {
      const lugar = MAX_IMAGENES_GUIA - adjuntas.length;
      const nuevas = await Promise.all(Array.from(archivos).slice(0, lugar).map(imagenParaGuia));
      setAdjuntas((a) => [...a, ...nuevas].slice(0, MAX_IMAGENES_GUIA));
      if (archivos.length > lugar) setErrorImagen(`Podés adjuntar hasta ${MAX_IMAGENES_GUIA} imágenes por mensaje.`);
    } catch (e) {
      setErrorImagen(e instanceof Error ? e.message : "No pudimos leer la imagen.");
    }
  }

  const sugerido = borrador ? horarioSugerido(borrador.formato, fecha) : null;
  const hora = horaElegida ?? sugerido?.hora ?? "10:00";
  const pieza: Pieza | null = borrador && {
    id: editando.id,
    estudioId: marca.id,
    ...borrador,
    fecha,
    hora,
    estado: "cambios",
    version: editando.version + 1,
    actualizada: new Date().toISOString(),
  };
  const alertas = pieza ? revisar(pieza.contenido, marca.rubro) : [];
  // Las historias que acompañan a una publicación no cuentan como repetición del tema.
  const parecidas = borrador ? sobreElMismoTema(borrador.tema, memoria).filter((r) => r.formato !== "historia" || borrador.formato === "historia") : [];

  function guardar() {
    if (!pieza) return;
    // Si la pieza ya tenía una foto elegida, se conserva aunque el texto se haya rehecho.
    const foto = editando.contenido.imagen;
    const aGuardar = foto && !pieza.contenido.imagen ? { ...pieza, contenido: { ...pieza.contenido, imagen: foto } } : pieza;
    const comentario = pedidos.join(" · ").slice(0, 300) || "Corregida con el asistente";
    guardarPieza({ ...aGuardar, estado: "cambios", comentario }, "cambios", comentario);
    // Si la marca repite el mismo tipo de pedido, Posty lo aprende como preferencia.
    let aprendida = marca;
    for (const p of pedidos) aprendida = aprenderDelPedido(aprendida, p) ?? aprendida;
    if (aprendida !== marca) guardarEstudio(aprendida);
    alCambiarSucio?.(false);
    alGuardar(pieza.id);
  }

  const ultimo = mensajes.at(-1);

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Boton onClick={() => (pedidos.length ? setSaliendo(true) : alCerrar())} className="min-h-11 md:min-h-9">
          ← Volver a la pieza
        </Boton>
        {ia !== null && (
          <span className="inline-flex items-center gap-2 rounded-full border border-linea bg-panel px-3 py-1.5 text-xs text-suave">
            <span className={`size-2 rounded-full ${ia ? "bg-emerald-500" : "bg-amber-500"}`} />
            {ia ? "IA conectada" : "Modo demo: textos de ejemplo"}
          </span>
        )}
      </div>
      {saliendo && (
        <Confirmacion
          titulo="¿Salir sin guardar?"
          confirmar="Salir sin guardar"
          cancelar="Seguir corrigiendo"
          onConfirmar={() => {
            alCambiarSucio?.(false);
            alCerrar();
          }}
          onCerrar={() => setSaliendo(false)}
        >
          Los cambios que pediste en la conversación todavía no se guardaron.
        </Confirmacion>
      )}

      <div className="mb-4 flex rounded-xl border border-linea bg-panel p-1 text-sm font-medium xl:hidden">
        {(
          [
            ["chat", "Conversación"],
            ["pieza", "Cómo queda"],
          ] as const
        ).map(([clave, nombre]) => (
          <button
            key={clave}
            type="button"
            aria-pressed={vista === clave}
            onClick={() => setVista(clave)}
            className={`min-h-11 md:min-h-9 flex-1 rounded-lg transition ${vista === clave ? "bg-tinta text-fondo" : "text-suave"}`}
          >
            {nombre}
            {clave === "pieza" && pieza && vista !== "pieza" && <span className="ml-1.5 inline-block size-2 rounded-full bg-emerald-500" />}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,400px)] xl:items-start">
        <Tarjeta
          className={`flex h-[calc(100dvh-22rem)] min-h-[320px] flex-col overflow-hidden xl:sticky xl:top-6 xl:h-[calc(100dvh-8rem)] ${vista === "chat" ? "" : "max-xl:hidden"}`}
        >
          <div className="flex-1 overflow-y-auto p-4 md:p-5">
            <div className="flex flex-col gap-3">
              {mensajes.map((m, i) => (
                <div key={i} className={`flex flex-col gap-2 ${m.rol === "usuario" ? "items-end" : "items-start"}`}>
                  {m.imagenes && (
                    <div className="flex max-w-[88%] flex-wrap justify-end gap-1.5">
                      {m.imagenes.map((src, n) => (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img key={n} src={src} alt="Imagen que adjuntaste" className="size-20 rounded-xl object-cover" />
                      ))}
                    </div>
                  )}
                  <p
                    className={`max-w-[88%] whitespace-pre-line rounded-2xl px-4 py-2.5 text-[15px] leading-relaxed ${
                      m.rol === "usuario" ? "rounded-br-md bg-tinta text-fondo" : "rounded-bl-md bg-realce"
                    }`}
                  >
                    {m.texto}
                  </p>
                  {m.conPieza && pieza && i === mensajes.length - 1 && (
                    <button
                      type="button"
                      onClick={() => setVista("pieza")}
                      className="flex max-w-[88%] items-center gap-3 rounded-2xl border border-linea bg-panel p-2.5 pr-4 text-left xl:hidden"
                    >
                      <span className="w-14 shrink-0">
                        <Miniatura estudio={marca} pieza={pieza} className="rounded-lg" />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium">{pieza.contenido.titulo}</span>
                        <span className="text-xs text-suave">Ver la pieza completa</span>
                      </span>
                    </button>
                  )}
                </div>
              ))}
              {pensando && (
                <p className="flex w-fit items-center gap-1.5 rounded-2xl rounded-bl-md bg-realce px-4 py-3.5" aria-label="El asistente está escribiendo">
                  {[0, 1, 2].map((n) => (
                    <span
                      key={n}
                      className="size-1.5 rounded-full bg-suave animate-[latir_1s_ease-in-out_infinite]"
                      style={{ animationDelay: `${n * 0.15}s` }}
                    />
                  ))}
                </p>
              )}
              <div ref={fin} />
            </div>
          </div>

          <div className="border-t border-linea p-3 md:p-4">
            {anteriores.length > 0 && !pensando && (
              <button
                type="button"
                onClick={() => {
                  setBorrador(anteriores.at(-1)!);
                  setAnteriores((h) => h.slice(0, -1));
                  setMensajes((m) => [...m, { rol: "asistente", texto: "Volví a la versión anterior." }]);
                }}
                className="toque mb-2 inline-flex items-center gap-1.5 text-sm text-suave underline underline-offset-4 hover:text-tinta"
              >
                <Icono nombre="rehacer" className="size-4 -scale-x-100" />
                Deshacer el último cambio
              </button>
            )}
            {!pensando && ultimo?.rol === "asistente" && (ultimo.sugerencias?.length ?? 0) > 0 && (
              <div className="mb-2.5 flex flex-wrap gap-2">
                {ultimo.sugerencias!.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => enviar(s)}
                    className="min-h-11 shrink-0 rounded-full border md:min-h-0 border-linea px-3 py-1.5 text-sm hover:bg-realce"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}
            {adjuntas.length > 0 && (
              <div className="mb-2.5 flex flex-wrap gap-2">
                {adjuntas.map((src, n) => (
                  <span key={n} className="relative">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={src} alt="Imagen para guiar la pieza" className="size-16 rounded-xl object-cover" />
                    <button
                      type="button"
                      aria-label="Quitar imagen"
                      onClick={() => setAdjuntas((a) => a.filter((_, i) => i !== n))}
                      className="absolute -right-1.5 -top-1.5 grid size-6 place-items-center rounded-full bg-tinta text-xs text-fondo"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
            {errorImagen && <p className="mb-2 text-xs text-red-600">{errorImagen}</p>}
            <form
              className="flex items-end gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                enviar(texto);
              }}
            >
              {puedeGuiar && (
                <>
                  <input
                    ref={entradaImagen}
                    type="file"
                    accept="image/*"
                    multiple
                    hidden
                    onChange={(e) => {
                      void sumarImagenes(e.target.files);
                      e.target.value = "";
                    }}
                  />
                  <Boton
                    type="button"
                    aria-label="Adjuntar imágenes para guiar la pieza"
                    title="Adjuntar imágenes para guiar la pieza"
                    disabled={pensando || adjuntas.length >= MAX_IMAGENES_GUIA}
                    onClick={() => entradaImagen.current?.click()}
                    className="px-3.5"
                  >
                    <Icono nombre="foto" className="size-4" />
                  </Boton>
                </>
              )}
              <textarea
                rows={1}
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    enviar(texto);
                  }
                }}
                placeholder="Pedí un cambio. Por ejemplo: hacelo más corto"
                aria-label="Mensaje para el asistente"
                className={`${CAMPO} max-h-32 min-h-11 resize-none`}
              />
              <Boton type="submit" variante="primario" disabled={(!texto.trim() && adjuntas.length === 0) || pensando} aria-label="Enviar" className="px-3.5">
                <Icono nombre="enviar" className="size-4" />
              </Boton>
            </form>
          </div>
        </Tarjeta>

        <div className={`min-w-0 ${vista === "pieza" ? "" : "max-xl:hidden"}`}>
          {!pieza ? (
            <div className="grid min-h-80 place-items-center rounded-2xl border border-dashed border-linea px-6 py-16 text-center">
              <div>
                <Icono nombre="generar" className="mx-auto size-7 text-suave" />
                <p className="mt-3 text-sm font-medium">La pieza va a aparecer acá</p>
                <p className="mt-1 text-sm text-suave">Con la imagen o el guion, el texto, los hashtags y el horario sugerido.</p>
              </div>
            </div>
          ) : (
            <div className={`flex flex-col gap-4 transition ${pensando ? "opacity-50" : ""}`}>
              <MarcoInstagram estudio={marca} pieza={pieza} />

              <Cumplimiento alertas={alertas} />

              {parecidas.length > 0 && (
                <p className="flex items-start gap-2.5 rounded-2xl border border-linea bg-panel px-4 py-3 text-sm">
                  <Icono nombre="historial" className="mt-0.5 size-4 shrink-0 text-suave" />
                  <span>
                    Ya hay {parecidas.length === 1 ? "una pieza" : `${parecidas.length} piezas`} sobre este tema: “{parecidas[0].titulo}” (
                    {fechaCorta(parecidas[0].fecha)}).{" "}
                    {parecidas.some((r) => r.titulo === pieza.contenido.titulo)
                      ? "Tiene el mismo título: pedile al asistente otra versión para no repetirla."
                      : "Esta tiene otro enfoque, así que no se repite."}
                  </span>
                </p>
              )}

              <Tarjeta className="p-5">
                <h2 className="text-sm font-semibold">Texto de la publicación</h2>
                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed">{pieza.contenido.texto}</p>
                <p className="mt-3 text-sm text-sky-700 dark:text-sky-400">{pieza.contenido.hashtags.join(" ")}</p>
                {(pieza.formato === "reel" || pieza.formato === "historia") && (
                  <>
                    <h2 className="mt-5 text-sm font-semibold">Guion</h2>
                    <ol className="mt-2 flex flex-col gap-2 text-sm leading-relaxed">
                      {guionDe(pieza).map((linea) => (
                        <li key={linea}>{linea}</li>
                      ))}
                    </ol>
                  </>
                )}
                {origen && NOTA_ORIGEN[origen] && <p className="mt-4 text-xs text-suave">{NOTA_ORIGEN[origen]}</p>}
              </Tarjeta>

              <Tarjeta className="p-5">
                <h2 className="text-sm font-semibold">¿Cuándo se publica?</h2>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className="mb-1.5 block text-xs text-suave">Día</span>
                    <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} className={CAMPO} />
                  </label>
                  <label className="block">
                    <span className="mb-1.5 block text-xs text-suave">Horario</span>
                    <input type="time" value={hora} onChange={(e) => setHoraElegida(e.target.value)} className={CAMPO} />
                  </label>
                </div>
                {sugerido && (
                  <p className="mt-2 flex items-start gap-2 text-xs text-suave">
                    <Icono nombre="reloj" className="mt-px size-3.5 shrink-0" />
                    <span>
                      Sugerido: {sugerido.hora} h. {sugerido.motivo}
                      {hora !== sugerido.hora && (
                        <button type="button" onClick={() => setHoraElegida(null)} className="relative ml-1 underline underline-offset-2 after:absolute after:-inset-x-2 after:-inset-y-3 after:content-['']">
                          Usar el sugerido
                        </button>
                      )}
                    </span>
                  </p>
                )}
              </Tarjeta>

              <Boton variante="primario" className="w-full" disabled={pensando || !fecha} onClick={guardar}>
                Guardar cambios
              </Boton>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
