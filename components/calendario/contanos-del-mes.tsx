"use client";

import { useEffect, useRef, useState } from "react";
import { Boton, CAMPO, Icono } from "@/components/ui";
import { CONTEXTO_VACIO, FOCOS, MAX_CONTEXTO, type ContextoMes } from "@/lib/contexto-mes";

const ETIQUETA = "text-sm font-semibold";
const AYUDA = "mt-0.5 text-[13px] leading-snug text-suave";

// Ventana previa a armar el mes: unas preguntas cortas para que las piezas hablen de lo que realmente
// pasa en el negocio. Todo es opcional: se puede saltear y armar igual con el perfil.
// En el celular ocupa la pantalla entera; en pantallas grandes es una tarjeta centrada.
export function ContanosDelMes(props: Propiedades) {
  // Al cerrarse se desmonta: cada vez que se abre parte de lo último guardado para el mes.
  return props.abierta ? <Dialogo {...props} /> : null;
}

interface Propiedades {
  abierta: boolean;
  mes: string; // "octubre de 2026"
  piezas: number; // cuántas piezas se van a armar
  areas: string[]; // servicios o áreas del perfil, para destacar con un toque
  fotos: number; // fotos propias cargadas (0 si el plan no las incluye o no cargó ninguna)
  inicial: ContextoMes;
  onArmar(contexto: ContextoMes, usarFotos: boolean): void;
  onCerrar(): void;
}

function Dialogo({
  mes,
  piezas,
  areas,
  fotos,
  inicial,
  onArmar,
  onCerrar,
}: Propiedades) {
  const [datos, setDatos] = useState<ContextoMes>(inicial);
  const [usarFotos, setUsarFotos] = useState(true);
  const primero = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const cerrar = (e: KeyboardEvent) => e.key === "Escape" && onCerrar();
    document.addEventListener("keydown", cerrar);
    return () => document.removeEventListener("keydown", cerrar);
  }, [onCerrar]);

  // Mientras está abierta, la página de atrás no se desplaza; y el foco entra a la ventana.
  useEffect(() => {
    const anterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    primero.current?.focus();
    return () => {
      document.body.style.overflow = anterior;
    };
  }, []);

  const cambiar = (parcial: Partial<ContextoMes>) => setDatos((d) => ({ ...d, ...parcial }));
  const lineasSumar = datos.sumar.split("\n").map((l) => l.trim().toLowerCase());
  const destacadas = areas.filter((a) => lineasSumar.includes(a.toLowerCase()));

  function alternarArea(area: string) {
    const lineas = datos.sumar.split("\n");
    const i = lineas.findIndex((l) => l.trim().toLowerCase() === area.toLowerCase());
    if (i >= 0) lineas.splice(i, 1);
    else if (lineas.length === 1 && lineas[0].trim() === "") lineas[0] = area;
    else lineas.push(area);
    cambiar({ sumar: lineas.join("\n") });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="presentation">
      <button
        type="button"
        aria-label="Cerrar"
        tabIndex={-1}
        onClick={onCerrar}
        className="absolute inset-0 bg-tinta/55 backdrop-blur-[2px]"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-contanos"
        className="relative flex max-h-[100dvh] w-full flex-col overflow-hidden bg-panel shadow-2xl sm:max-h-[min(92dvh,760px)] sm:max-w-2xl sm:rounded-3xl"
      >
        <header className="flex items-start justify-between gap-4 border-b border-linea px-5 py-4 sm:px-7 sm:py-5">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-suave">Paso 1 de 2 · Tu mes</p>
            <h2 id="titulo-contanos" className="mt-1 text-xl font-bold tracking-tight">
              Contanos de tu mes de {mes.split(" de ")[0].toLowerCase()}
            </h2>
            <p className="mt-1 text-sm text-suave">
              Con lo que ya cargaste en tu perfil te proponemos {piezas} {piezas === 1 ? "pieza" : "piezas"}. Si nos contás
              un poco más, salen más tuyas. Todo es opcional y antes de armar nada vas a poder revisar la propuesta.
            </p>
          </div>
          <button
            ref={primero}
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar"
            className="grid size-10 shrink-0 place-items-center rounded-xl text-suave hover:bg-realce hover:text-tinta"
          >
            <Icono nombre="cerrar" className="size-5" />
          </button>
        </header>

        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5 sm:px-7">
          <fieldset>
            <legend className={ETIQUETA}>¿Qué querés lograr este mes?</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {FOCOS.map((f) => (
                <button
                  key={f}
                  type="button"
                  aria-pressed={datos.foco === f}
                  onClick={() => cambiar({ foco: datos.foco === f ? "" : f })}
                  className={`min-h-10 rounded-full border px-3.5 text-sm font-medium transition ${
                    datos.foco === f ? "border-tinta bg-tinta text-fondo" : "border-linea bg-panel hover:bg-realce"
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </fieldset>

          <label className="block">
            <span className={ETIQUETA}>¿Qué pasó este mes que valga la pena contar?</span>
            <span className={`${AYUDA} block`}>
              Una novedad, un evento, algo que mejoraste o una pregunta que te hicieron mucho.
            </span>
            <textarea
              value={datos.novedades}
              onChange={(e) => cambiar({ novedades: e.target.value })}
              maxLength={MAX_CONTEXTO}
              rows={3}
              placeholder="Ej.: abrimos un nuevo horario de tarde; sumamos a una profesional al equipo…"
              className={`${CAMPO} mt-2 resize-y`}
            />
          </label>

          <div>
            <label htmlFor="sumar-mes" className={`${ETIQUETA} block`}>
              ¿Qué te gustaría sumar o destacar?
            </label>
            <p className={AYUDA}>Una idea por línea: cada una se convierte en una pieza del mes.</p>
            {areas.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {areas.slice(0, 8).map((a) => {
                  const activa = destacadas.includes(a);
                  return (
                    <button
                      key={a}
                      type="button"
                      aria-pressed={activa}
                      onClick={() => alternarArea(a)}
                      className={`min-h-9 rounded-full border px-3 text-[13px] font-medium transition ${
                        activa ? "border-tinta bg-tinta text-fondo" : "border-linea bg-panel hover:bg-realce"
                      }`}
                    >
                      {activa ? "✓ " : "+ "}
                      {a}
                    </button>
                  );
                })}
              </div>
            )}
            <textarea
              id="sumar-mes"
              value={datos.sumar}
              onChange={(e) => cambiar({ sumar: e.target.value })}
              maxLength={MAX_CONTEXTO}
              rows={3}
              placeholder={"Ej.:\nCómo preparar la primera consulta\nPromo de temporada"}
              className={`${CAMPO} mt-2 resize-y`}
            />
          </div>

          <label className="block">
            <span className={ETIQUETA}>¿Hay fechas, promociones u horarios especiales?</span>
            <span className={`${AYUDA} block`}>Feriados, descuentos, cierres por vacaciones, lanzamientos.</span>
            <textarea
              value={datos.fechas}
              onChange={(e) => cambiar({ fechas: e.target.value })}
              maxLength={MAX_CONTEXTO}
              rows={2}
              placeholder="Ej.: del 20 al 25 cerramos; 15% de descuento hasta el viernes…"
              className={`${CAMPO} mt-2 resize-y`}
            />
          </label>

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

        <footer className="flex flex-col-reverse gap-2 border-t border-linea bg-panel px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:flex-row sm:items-center sm:justify-between sm:px-7">
          <Boton variante="sutil" onClick={() => onArmar(CONTEXTO_VACIO, fotos > 0 && usarFotos)}>
            Saltear
          </Boton>
          <Boton variante="primario" className="min-h-12 sm:min-w-52" onClick={() => onArmar(datos, fotos > 0 && usarFotos)}>
            Ver la propuesta
            <Icono nombre="derecha" className="size-4" />
          </Boton>
        </footer>
      </div>
    </div>
  );
}
