"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Cumplimiento } from "@/components/cumplimiento";
import { MarcoInstagram } from "@/components/instagram/marco";
import { useEstudio } from "@/components/proveedor-datos";
import { Boton, CAMPO, Encabezado, Icono, Tarjeta } from "@/components/ui";
import { revisar, revisarTexto } from "@/lib/cumplimiento";
import { aISO, fechaLarga, hoyISO } from "@/lib/fechas";
import { consultarIA, pedirContenido } from "@/lib/ia/cliente";
import type { Origen } from "@/lib/ia/tipos";
import { areaSugerida, guionDe, horarioSugerido } from "@/lib/piezas";
import { nuevoId, temaProhibido } from "@/lib/texto";
import { FORMATOS, type Formato, type Pieza } from "@/lib/tipos";

const DETALLE: Record<Formato, string> = {
  post: "Una imagen con la idea central",
  carrusel: "Varias láminas, paso a paso",
  historia: "Vertical, breve, 24 horas",
  reel: "Video corto con guion",
};

// Primer día hábil, desde mañana, en el que el estudio no tiene nada planificado.
function proximoDiaLibre(piezas: Pieza[]) {
  const ocupados = new Set(piezas.filter((p) => p.estado !== "descartada").map((p) => p.fecha));
  const dia = new Date(hoyISO() + "T00:00:00Z");
  for (let i = 0; i < 60; i++) {
    dia.setUTCDate(dia.getUTCDate() + 1);
    const iso = aISO(dia.getUTCFullYear(), dia.getUTCMonth(), dia.getUTCDate());
    if (dia.getUTCDay() !== 0 && dia.getUTCDay() !== 6 && !ocupados.has(iso)) return iso;
  }
  return hoyISO();
}

const ORIGEN: Record<Origen, string> = {
  claude: "Texto redactado por la IA para este tema.",
  ejemplo: "Texto de ejemplo prearmado para este tema.",
  generico:
    "Texto de ejemplo general: todavía no hay uno prearmado para este tema. Con la IA conectada se redacta a medida.",
};

export function Generador() {
  const { listo, estudio } = useEstudio();
  return listo && estudio ? <Formulario key={estudio.id} /> : null;
}

function Formulario() {
  const { estudio, piezas, guardarPieza } = useEstudio();
  const [tema, setTema] = useState("");
  const [formato, setFormato] = useState<Formato>("post");
  const [areaElegida, setAreaElegida] = useState<string | null>(null);
  const [fecha, setFecha] = useState(() => proximoDiaLibre(piezas));
  const [horaElegida, setHoraElegida] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [borrador, setBorrador] = useState<{ pieza: Pieza; origen: Origen; aviso?: string } | null>(null);
  const [enviada, setEnviada] = useState(false);
  const [ia, setIa] = useState<boolean | null>(null);
  const resultado = useRef<HTMLDivElement>(null);

  useEffect(() => {
    consultarIA().then(setIa);
  }, []);

  if (!estudio) return null;

  const sugerido = horarioSugerido(formato, fecha);
  const hora = horaElegida ?? sugerido.hora;
  const limpio = tema.trim();
  // El área se propone según el tema, salvo que la persona elija otra.
  const area = areaElegida ?? areaSugerida(limpio, estudio.areas) ?? estudio.areas[0] ?? "";
  const prohibido = temaProhibido(limpio, estudio.temasProhibidos);
  const temaConAlerta = revisarTexto(limpio).length > 0;
  const puedeGenerar = limpio.length > 3 && !prohibido && !temaConAlerta && !!fecha && !cargando;

  async function generar(otraVersion = false) {
    setCargando(true);
    setError(null);
    setEnviada(false);
    try {
      const r = await pedirContenido(estudio!, {
        tema: limpio,
        formato,
        area,
        anterior: otraVersion ? borrador?.pieza.contenido : undefined,
      });
      setBorrador({
        origen: r.origen,
        aviso: r.aviso,
        pieza: {
          id: otraVersion && borrador ? borrador.pieza.id : nuevoId("p"),
          estudioId: estudio!.id,
          formato,
          area,
          tema: limpio,
          fecha,
          hora,
          estado: "pendiente",
          version: 1,
          actualizada: new Date().toISOString(),
          contenido: r.contenido,
        },
      });
      requestAnimationFrame(() => resultado.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo generar la pieza.");
    } finally {
      setCargando(false);
    }
  }

  function enviar() {
    if (!borrador) return;
    guardarPieza({ ...borrador.pieza, fecha, hora }, "generada");
    setEnviada(true);
  }

  function reiniciar() {
    setBorrador(null);
    setEnviada(false);
    setTema("");
    setHoraElegida(null);
    setAreaElegida(null);
    setFecha(proximoDiaLibre(piezas));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const pieza = borrador && { ...borrador.pieza, fecha, hora };
  const alertas = pieza ? revisar(pieza.contenido) : [];

  return (
    <>
      <Encabezado
        titulo="Generador"
        descripcion="Elegí un tema y un formato. La pieza sale con la marca del estudio, lista para mandar a aprobación."
      >
        {ia !== null && (
          <span className="inline-flex items-center gap-2 rounded-full border border-linea bg-panel px-3 py-1.5 text-xs text-suave">
            <span className={`size-2 rounded-full ${ia ? "bg-emerald-500" : "bg-amber-500"}`} />
            {ia ? "IA conectada" : "Modo demo: textos de ejemplo"}
          </span>
        )}
      </Encabezado>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)] lg:items-start">
        <Tarjeta className="p-5 md:p-7">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">Tema</span>
            <textarea
              rows={2}
              value={tema}
              onChange={(e) => setTema(e.target.value)}
              placeholder="Por ejemplo: qué hacer si te despiden"
              className={CAMPO}
            />
          </label>
          {prohibido && (
            <p className="mt-2 flex items-start gap-2 rounded-xl bg-red-100 px-3.5 py-3 text-sm text-red-900 dark:bg-red-400/15 dark:text-red-200">
              <Icono nombre="alerta" className="mt-0.5 size-4 shrink-0" />
              <span>
                Coincide con un tema prohibido del estudio: <strong>{prohibido}</strong>.
              </span>
            </p>
          )}
          {!prohibido && temaConAlerta && (
            <p className="mt-2 flex items-start gap-2 rounded-xl bg-red-100 px-3.5 py-3 text-sm text-red-900 dark:bg-red-400/15 dark:text-red-200">
              <Icono nombre="alerta" className="mt-0.5 size-4 shrink-0" />
              <span>El tema tiene que ser general y educativo, sin promesas, casos de clientes ni comparaciones.</span>
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            {estudio.temasPermitidos.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTema(t)}
                className={`rounded-full border px-3 py-1.5 text-left text-sm transition ${
                  t === limpio ? "border-tinta bg-realce" : "border-linea hover:bg-realce"
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <span className="mb-1.5 mt-6 block text-sm font-medium">Formato</span>
          <div className="grid grid-cols-2 gap-2.5">
            {(Object.keys(FORMATOS) as Formato[]).map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={formato === f}
                onClick={() => setFormato(f)}
                className={`rounded-xl border p-3 text-left transition ${
                  formato === f ? "border-tinta bg-realce" : "border-linea hover:bg-realce"
                }`}
              >
                <span className="flex items-center gap-2 text-sm font-semibold">
                  <Icono nombre={f} className="size-4" />
                  {FORMATOS[f]}
                </span>
                <span className="mt-1 block text-xs text-suave">{DETALLE[f]}</span>
              </button>
            ))}
          </div>

          <label className="mt-6 block">
            <span className="mb-1.5 block text-sm font-medium">Área de práctica</span>
            <select value={area} onChange={(e) => setAreaElegida(e.target.value)} className={CAMPO}>
              {estudio.areas.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
          </label>

          <div className="mt-6 grid grid-cols-2 gap-3">
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium">Día</span>
              <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} className={CAMPO} />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium">Horario</span>
              <input type="time" value={hora} onChange={(e) => setHoraElegida(e.target.value)} className={CAMPO} />
            </label>
          </div>
          <p className="mt-2 flex items-start gap-2 text-xs text-suave">
            <Icono nombre="reloj" className="mt-px size-3.5 shrink-0" />
            <span>
              Sugerido: {sugerido.hora} h. {sugerido.motivo}
              {horaElegida && horaElegida !== sugerido.hora && (
                <button type="button" onClick={() => setHoraElegida(null)} className="ml-1 underline underline-offset-2">
                  Usar el sugerido
                </button>
              )}
            </span>
          </p>

          <Boton variante="primario" className="mt-6 w-full" disabled={!puedeGenerar} onClick={() => generar(false)}>
            <Icono nombre="generar" className="size-4" />
            {cargando ? "Generando…" : borrador ? "Generar de nuevo" : "Generar pieza"}
          </Boton>
          {error && <p className="mt-3 text-sm text-red-700 dark:text-red-300">{error}</p>}
        </Tarjeta>

        <div ref={resultado} className="scroll-mt-20">
          {!pieza ? (
            <div className="grid min-h-80 place-items-center rounded-2xl border border-dashed border-linea px-6 py-16 text-center">
              <div>
                <Icono nombre="generar" className="mx-auto size-7 text-suave" />
                <p className="mt-3 text-sm font-medium">{cargando ? "Armando la pieza…" : "La pieza va a aparecer acá"}</p>
                <p className="mt-1 text-sm text-suave">Con el texto, los hashtags, el horario y la imagen o el guion.</p>
              </div>
            </div>
          ) : (
            <div className={`grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,360px)_minmax(0,1fr)] ${cargando ? "opacity-50" : ""}`}>
              <MarcoInstagram estudio={estudio} pieza={pieza} />

              <div className="flex flex-col gap-4">
                <Cumplimiento alertas={alertas} />

                <Tarjeta className="p-5">
                  <h2 className="text-sm font-semibold">Texto de la publicación</h2>
                  <p className="mt-2 whitespace-pre-line text-sm leading-relaxed">{pieza.contenido.texto}</p>
                  <p className="mt-3 text-sm text-sky-700 dark:text-sky-400">{pieza.contenido.hashtags.join(" ")}</p>
                </Tarjeta>

                {(pieza.formato === "reel" || pieza.formato === "historia") && (
                  <Tarjeta className="p-5">
                    <h2 className="text-sm font-semibold">Guion</h2>
                    <ol className="mt-2 flex flex-col gap-2 text-sm leading-relaxed">
                      {guionDe(pieza).map((linea) => (
                        <li key={linea}>{linea}</li>
                      ))}
                    </ol>
                  </Tarjeta>
                )}

                <p className="flex items-start gap-2 text-xs text-suave">
                  <Icono nombre="reloj" className="mt-px size-3.5 shrink-0" />
                  <span className="first-letter:uppercase">
                    {fechaLarga(pieza.fecha)}, {pieza.hora} h. {borrador!.aviso ?? ORIGEN[borrador!.origen]}
                  </span>
                </p>

                {enviada ? (
                  <div className="rounded-2xl border border-emerald-600/25 bg-emerald-50 p-4 text-sm text-emerald-900 dark:bg-emerald-400/10 dark:text-emerald-200">
                    <p className="font-semibold">Enviada a la bandeja de aprobación</p>
                    <p className="mt-0.5 opacity-80">Ya figura en el calendario como pendiente.</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Link
                        href={`/${estudio.slug}/aprobacion?pieza=${pieza.id}`}
                        className="inline-flex min-h-10 items-center rounded-xl bg-tinta px-4 text-sm font-medium text-fondo"
                      >
                        Ir a aprobación
                      </Link>
                      <Boton onClick={reiniciar}>Crear otra pieza</Boton>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    <Boton variante="primario" className="flex-1" disabled={cargando} onClick={enviar}>
                      Enviar a aprobación
                    </Boton>
                    <Boton disabled={cargando} onClick={() => generar(true)}>
                      <Icono nombre="rehacer" className="size-4" />
                      Otra versión
                    </Boton>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
