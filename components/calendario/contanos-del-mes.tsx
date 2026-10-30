"use client";

import { useState } from "react";
import { Boton, CAMPO, Icono } from "@/components/ui";
import {
  completitud,
  CONTEXTO_VACIO,
  efemeridesDe,
  FOCOS,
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

// Lista de lo que la marca quiere destacar: se escribe una idea (o se toca un servicio), se suma, y cada una se puede quitar.
// Por dentro sigue siendo un texto con una idea por línea.
function Destacar({ texto, areas, piezas, onCambio }: { texto: string; areas: string[]; piezas: number; onCambio(texto: string): void }) {
  const [nueva, setNueva] = useState("");
  const lineas = texto.split("\n").map((l) => l.trim()).filter(Boolean);
  const lleno = texto.length >= MAX_CONTEXTO - 10;

  function sumar() {
    const limpia = nueva.trim().replace(/\s+/g, " ");
    if (limpia && !tieneLinea(texto, limpia) && texto.length + limpia.length + 1 <= MAX_CONTEXTO) onCambio(alternarLinea(texto, limpia));
    setNueva("");
  }

  return (
    <div className="mt-2.5">
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          sumar();
        }}
      >
        <input
          value={nueva}
          onChange={(e) => setNueva(e.target.value)}
          maxLength={120}
          disabled={lleno}
          aria-label="Una idea para destacar este mes"
          placeholder="Escribí una idea. Ej.: Cómo preparar la primera consulta"
          className={`${CAMPO} min-w-0 flex-1`}
        />
        <Boton type="submit" variante="primario" disabled={!nueva.trim() || lleno}>
          Sumar
        </Boton>
      </form>

      {areas.length > 0 && (
        <>
          <p className="mt-3 text-xs text-suave">O tocá uno de tus servicios para sumarlo:</p>
          <Sumables opciones={areas} texto={texto} onAlternar={(l) => onCambio(alternarLinea(texto, l))} />
        </>
      )}

      <div className="mt-3.5 rounded-2xl border border-linea bg-fondo/60 p-3">
        {lineas.length === 0 ? (
          <p className="text-sm text-suave">Todavía no sumaste nada. Es opcional: si lo dejás vacío, elegimos los temas por vos.</p>
        ) : (
          <>
            <p className="text-xs font-medium text-suave">
              {lineas.length === 1 ? "Sumaste 1 idea" : `Sumaste ${lineas.length} ideas`} · este mes armamos {piezas} {piezas === 1 ? "pieza" : "piezas"}
              {lineas.length > piezas && ` (usamos las primeras ${piezas})`}
            </p>
            <ol className="mt-2 flex flex-col gap-1.5">
              {lineas.map((l, i) => (
                <li key={l} className={`flex items-center gap-2.5 rounded-xl bg-panel py-1 pl-3 pr-1 text-sm ${i >= piezas ? "opacity-50" : ""}`}>
                  <span className="grid size-5 shrink-0 place-items-center rounded-full bg-realce text-[11px] font-bold text-suave">{i + 1}</span>
                  <span className="min-w-0 flex-1 break-words">{l}</span>
                  <button
                    type="button"
                    onClick={() => onCambio(alternarLinea(texto, l))}
                    aria-label={`Quitar “${l}”`}
                    className="grid size-11 shrink-0 place-items-center rounded-full text-suave hover:bg-realce hover:text-tinta md:size-9"
                  >
                    <Icono nombre="cerrar" className="size-4" />
                  </button>
                </li>
              ))}
            </ol>
          </>
        )}
      </div>
      {lleno && <p className="mt-2 text-xs text-suave">Llegaste al máximo de texto. Quitá alguna idea para sumar otra.</p>}
    </div>
  );
}

function Dialogo({ mes, numeroMes, piezas, areas, fotos, inicial, onArmar, onCerrar }: Propiedades) {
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

      <div className="grid flex-1 content-start grid-cols-1 gap-x-10 gap-y-7 overflow-y-auto px-5 py-5 sm:px-7 sm:py-6 lg:grid-cols-2">
        <Seccion numero={1} titulo="¿Qué querés lograr este mes?" ayuda="Podés elegir varias.">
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

        <Seccion numero={5} titulo="¿Qué te gustaría destacar?" ayuda="Cada cosa que sumes se convierte en una pieza del mes.">
          <Destacar texto={datos.sumar} areas={areas.slice(0, 8)} piezas={piezas} onCambio={(sumar) => cambiar({ sumar })} />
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
