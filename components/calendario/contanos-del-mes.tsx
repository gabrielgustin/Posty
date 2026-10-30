"use client";

import { useState } from "react";
import { Boton, CAMPO, Icono } from "@/components/ui";
import {
  completitud,
  CONTEXTO_VACIO,
  efemeridesDe,
  FOCOS,
  type FocoSugerido,
  LLAMADOS,
  MAX_CONTEXTO,
  TIPOS,
  TONOS,
  type ContextoMes,
} from "@/lib/contexto-mes";
import { VentanaDelMes } from "./ventana-del-mes";

const ETIQUETA = "text-[15px] font-semibold";
const AYUDA = "mt-0.5 text-[13px] leading-snug text-suave";

// Paso 1 de "Completar el mes": preguntas cortas, casi todas de tocar opciones, para que las piezas
// hablen de lo que realmente pasa en el negocio. Todo es opcional: se puede saltear.
export function ContanosDelMes(props: Propiedades) {
  // Al cerrarse se desmonta: cada vez que se abre parte de lo último guardado para el mes.
  return props.abierta ? <Dialogo {...props} /> : null;
}

interface Propiedades {
  abierta: boolean;
  mes: string; // "Octubre de 2026"
  numeroMes: number; // 0 a 11, para sugerir fechas especiales
  piezas: number; // cuántas piezas se van a armar
  sugeridas: FocoSugerido[]; // focos recomendados para este mes (sin IA)
  areas: string[]; // servicios o áreas del perfil, para destacar con un toque
  fotos: number; // fotos propias cargadas (0 si el plan no las incluye o no cargó ninguna)
  inicial: ContextoMes;
  onArmar(contexto: ContextoMes, opciones: { usarFotos: boolean }): void;
  onCerrar(): void;
}

const CHIP = "min-h-11 rounded-full border px-3.5 text-sm font-medium transition";
const CHIP_ACTIVO = "border-tinta bg-tinta text-fondo";

function Chips({ opciones, elegidas, onAlternar }: { opciones: string[]; elegidas: string[]; onAlternar(opcion: string): void }) {
  const [escribiendo, setEscribiendo] = useState(false);
  const [texto, setTexto] = useState("");
  // Lo que la persona sumó por su cuenta queda como una opción más (se puede volver a tocar para sacarla).
  const todas = [...opciones, ...elegidas.filter((e) => !opciones.includes(e))];
  function sumar() {
    const limpio = texto.trim().slice(0, 80);
    if (limpio && !elegidas.includes(limpio) && elegidas.length < 8) onAlternar(limpio);
    setTexto("");
    setEscribiendo(false);
  }
  return (
    <div className="mt-2.5 flex flex-wrap gap-2">
      {todas.map((o) => {
        const activa = elegidas.includes(o);
        return (
          <button
            key={o}
            type="button"
            aria-pressed={activa}
            onClick={() => onAlternar(o)}
            className={`${CHIP} ${activa ? CHIP_ACTIVO : "border-linea bg-panel hover:bg-realce"}`}
          >
            {activa && <span aria-hidden="true">✓ </span>}
            {o}
          </button>
        );
      })}
      {escribiendo ? (
        <form
          className="flex min-w-0 flex-1 basis-60 gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            sumar();
          }}
        >
          <input
            autoFocus
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            maxLength={80}
            placeholder="Escribí el tuyo"
            aria-label="Sumar una opción propia"
            className={`${CAMPO} min-w-0 flex-1`}
          />
          <Boton type="submit" variante="primario" disabled={!texto.trim()}>
            Sumar
          </Boton>
        </form>
      ) : (
        <button type="button" onClick={() => setEscribiendo(true)} className={`${CHIP} border-dashed border-linea bg-panel text-suave hover:bg-realce`}>
          + Sumar otra
        </button>
      )}
    </div>
  );
}

// Toques que suman una línea a un campo de texto (servicios, fechas del mes).
function Sumables({ opciones, texto, onAlternar }: { opciones: string[]; texto: string; onAlternar(linea: string): void }) {
  return (
    <div className="mt-2.5 flex flex-wrap gap-2">
      {opciones.map((o) => {
        const activa = tieneLinea(texto, o);
        return (
          <button
            key={o}
            type="button"
            aria-pressed={activa}
            onClick={() => onAlternar(o)}
            className={`min-h-11 md:min-h-9 rounded-full border px-3 text-[13px] font-medium transition ${
              activa ? CHIP_ACTIVO : "border-dashed border-linea bg-panel hover:bg-realce"
            }`}
          >
            {activa ? "✓ " : "+ "}
            {o}
          </button>
        );
      })}
    </div>
  );
}

function Seccion({ numero, titulo, ayuda, children }: { numero: number; titulo: string; ayuda?: string; children: React.ReactNode }) {
  return (
    <section className="flex gap-3">
      <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-realce text-xs font-bold text-suave">{numero}</span>
      <div className="min-w-0 flex-1">
        <h3 className={ETIQUETA}>{titulo}</h3>
        {ayuda && <p className={AYUDA}>{ayuda}</p>}
        {children}
      </div>
    </section>
  );
}

function alternarLinea(texto: string, linea: string) {
  const lineas = texto.split("\n").filter((l) => l.trim());
  const i = lineas.findIndex((l) => l.trim().toLowerCase() === linea.toLowerCase());
  if (i >= 0) lineas.splice(i, 1);
  else lineas.push(linea);
  return lineas.join("\n");
}

const tieneLinea = (texto: string, linea: string) =>
  texto.split("\n").some((l) => l.trim().toLowerCase() === linea.toLowerCase());

function Dialogo({ mes, numeroMes, piezas, sugeridas, areas, fotos, inicial, onArmar, onCerrar }: Propiedades) {
  const [datos, setDatos] = useState<ContextoMes>(inicial);
  const [usarFotos, setUsarFotos] = useState(true);
  const opciones = { usarFotos: fotos > 0 && usarFotos };
  const cambiar = (parcial: Partial<ContextoMes>) => setDatos((d) => ({ ...d, ...parcial }));
  // Suma o saca una opción partiendo del último estado (dos toques seguidos no se pisan).
  const alternar = (campo: "focos" | "tonos" | "tipos" | "llamados") => (opcion: string) =>
    setDatos((d) => ({ ...d, [campo]: d[campo].includes(opcion) ? d[campo].filter((o) => o !== opcion) : [...d[campo], opcion] }));
  const avance = completitud(datos);
  const efemerides = efemeridesDe(numeroMes);

  return (
    <VentanaDelMes
      paso={1}
      titulo={`Contanos de tu mes de ${mes.split(" de ")[0].toLowerCase()}`}
      descripcion={`Vamos a proponerte ${piezas} ${piezas === 1 ? "pieza" : "piezas"}. Cuanto más nos contás, más tuyas salen. Todo es opcional y antes de armar nada vas a revisar la propuesta.`}
      onCerrar={onCerrar}
      pie={
        <>
          <Boton variante="sutil" onClick={() => onArmar(CONTEXTO_VACIO, opciones)}>
            Saltear este paso
          </Boton>
          <Boton variante="primario" className="min-h-12 sm:min-w-56" onClick={() => onArmar(datos, opciones)}>
            Ver la propuesta
            <Icono nombre="derecha" className="size-4" />
          </Boton>
        </>
      }
    >
      <div className="border-b border-linea bg-fondo/60 px-5 py-2.5 sm:px-7">
        <div className="flex items-center gap-3 text-xs">
          <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-realce" aria-hidden="true">
            <div className="h-full rounded-full bg-coral transition-all duration-500" style={{ width: `${Math.max(4, avance * 100)}%` }} />
          </div>
          <span className="shrink-0 font-medium text-suave">
            {avance === 0 ? "Tocá lo que aplique" : avance < 0.45 ? "¡Buen comienzo!" : avance < 0.85 ? "Va quedando muy tuyo" : "¡Tu mes va a salir a medida!"}
          </span>
        </div>
      </div>

      <div className="flex-1 space-y-7 overflow-y-auto px-5 py-5 sm:px-7 sm:py-6">
        <Seccion numero={1} titulo="¿Qué querés lograr este mes?" ayuda="Podés elegir varias.">
          {sugeridas.length > 0 && (
            <div className="mt-2.5 rounded-2xl border border-coral/50 bg-realce p-3.5">
              <p className="text-sm font-semibold">Te sugerimos para este mes</p>
              <ul className="mt-2 flex flex-col gap-2">
                {sugeridas.map((s) => {
                  const activa = datos.focos.includes(s.foco);
                  return (
                    <li key={s.foco} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
                      <span className="min-w-0 flex-1 basis-56 text-sm">
                        <strong className="font-medium">{s.foco}</strong>
                        <span className="block text-xs text-suave">{s.motivo}</span>
                      </span>
                      <button
                        type="button"
                        aria-pressed={activa}
                        onClick={() => alternar("focos")(s.foco)}
                        className={`${CHIP} ${activa ? CHIP_ACTIVO : "border-linea bg-panel hover:bg-fondo"}`}
                      >
                        {activa ? "✓ Elegida" : "Elegir"}
                      </button>
                    </li>
                  );
                })}
              </ul>
              <button
                type="button"
                onClick={() => setDatos((d) => ({ ...d, focos: [...new Set([...d.focos, ...sugeridas.map((s) => s.foco)])].slice(0, 8) }))}
                className="toque mt-2.5 text-sm font-medium underline underline-offset-4"
              >
                Elegir las sugeridas
              </button>
            </div>
          )}
          <Chips opciones={FOCOS} elegidas={datos.focos} onAlternar={alternar("focos")} />
        </Seccion>

        <Seccion numero={2} titulo="¿Qué te gustaría que se vea?" ayuda="Los tipos de contenido que más te gustan.">
          <Chips opciones={TIPOS} elegidas={datos.tipos} onAlternar={alternar("tipos")} />
        </Seccion>

        <Seccion numero={3} titulo="¿Cómo querés sonar?" ayuda="Se suma a la voz de tu perfil, no la reemplaza.">
          <Chips opciones={TONOS} elegidas={datos.tonos} onAlternar={alternar("tonos")} />
        </Seccion>

        <Seccion numero={4} titulo="¿Qué querés que haga la gente después de verlas?">
          <Chips opciones={LLAMADOS} elegidas={datos.llamados} onAlternar={alternar("llamados")} />
        </Seccion>

        <Seccion numero={5} titulo="¿Qué te gustaría destacar?" ayuda="Cada línea se convierte en una pieza del mes. Tocá tus servicios o escribí tus propias ideas.">
          {areas.length > 0 && <Sumables opciones={areas.slice(0, 8)} texto={datos.sumar} onAlternar={(l) => setDatos((d) => ({ ...d, sumar: alternarLinea(d.sumar, l) }))} />}
          <textarea
            aria-label="Ideas para destacar, una por línea"
            value={datos.sumar}
            onChange={(e) => cambiar({ sumar: e.target.value })}
            maxLength={MAX_CONTEXTO}
            rows={3}
            placeholder={"Ej.:\nCómo preparar la primera consulta\nNuestro nuevo horario de tarde"}
            className={`${CAMPO} mt-2.5 resize-y`}
          />
        </Seccion>

        <Seccion numero={6} titulo="¿Pasó algo que valga la pena contar?" ayuda="Una novedad, algo que mejoraste, una pregunta que te hicieron mucho.">
          <textarea
            aria-label="Novedades del mes"
            value={datos.novedades}
            onChange={(e) => cambiar({ novedades: e.target.value })}
            maxLength={MAX_CONTEXTO}
            rows={2}
            placeholder="Ej.: sumamos a una profesional al equipo; renovamos el local…"
            className={`${CAMPO} mt-2.5 resize-y`}
          />
        </Seccion>

        <Seccion numero={7} titulo="¿Hay fechas, promociones u horarios especiales?" ayuda="Tocá las fechas del mes que te sirvan o escribí las tuyas.">
          {efemerides.length > 0 && <Sumables opciones={efemerides} texto={datos.fechas} onAlternar={(l) => setDatos((d) => ({ ...d, fechas: alternarLinea(d.fechas, l) }))} />}
          <textarea
            aria-label="Fechas, promociones u horarios especiales"
            value={datos.fechas}
            onChange={(e) => cambiar({ fechas: e.target.value })}
            maxLength={MAX_CONTEXTO}
            rows={2}
            placeholder="Ej.: del 20 al 25 cerramos; 15% de descuento hasta el viernes…"
            className={`${CAMPO} mt-2.5 resize-y`}
          />
        </Seccion>

        <Seccion numero={8} titulo="¿Algo que NO quieras que aparezca?" ayuda="Un tema, una palabra o un enfoque que este mes preferís evitar.">
          <input
            aria-label="Qué evitar este mes"
            value={datos.evitar}
            onChange={(e) => cambiar({ evitar: e.target.value })}
            maxLength={MAX_CONTEXTO}
            placeholder="Ej.: no hablar de precios; nada sobre la mudanza todavía"
            className={`${CAMPO} mt-2.5`}
          />
        </Seccion>

        {fotos > 0 && (
          <label className="flex cursor-pointer items-start gap-3 rounded-2xl bg-realce p-4 text-sm">
            <input
              type="checkbox"
              checked={usarFotos}
              onChange={(e) => setUsarFotos(e.target.checked)}
              className="mt-0.5 size-4 shrink-0 accent-[var(--coral)]"
            />
            <span>
              <span className="block font-semibold">Usar mis fotos en las portadas</span>
              <span className="block text-[13px] text-suave">
                Repartimos tus {fotos} {fotos === 1 ? "foto" : "fotos"} entre las piezas. Después podés cambiar cada una.
              </span>
            </span>
          </label>
        )}
      </div>
    </VentanaDelMes>
  );
}
