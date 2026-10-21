"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CAMPO, Icono } from "@/components/ui";
import { buscarPorTexto } from "@/lib/selector";

// Desplegable con el estilo de Posty, en lugar del <select> del navegador. En pantallas grandes se abre debajo del campo
// (o arriba si no hay lugar); en el celular sube desde abajo como una hoja, con opciones fáciles de tocar. Se dibuja fuera
// del contenedor (portal), así no lo recortan las ventanas con desplazamiento. Teclado: flechas, Inicio/Fin, Enter o
// espacio para elegir, Escape para cerrar y escribir para saltar a una opción.
export interface OpcionSelector<T extends string = string> {
  valor: T;
  etiqueta: string;
}

interface Posicion {
  hoja: boolean;
  left: number;
  width: number;
  top?: number;
  bottom?: number;
  alto: number;
}

export function Selector<T extends string>({
  valor,
  opciones,
  onCambio,
  placeholder = "Elegí una opción",
  id,
  ariaLabel,
  disabled = false,
  chico = false,
  className = "",
}: {
  valor: T | "";
  opciones: readonly OpcionSelector<T>[];
  onCambio(valor: T): void;
  placeholder?: string;
  id?: string;
  ariaLabel?: string;
  disabled?: boolean;
  chico?: boolean; // versión compacta, para filas con poco lugar
  className?: string;
}) {
  const idLista = useId();
  const boton = useRef<HTMLButtonElement>(null);
  const lista = useRef<HTMLDivElement>(null);
  const escrito = useRef({ texto: "", hasta: 0 });
  const [pos, setPos] = useState<Posicion | null>(null);
  const [activo, setActivo] = useState(0);
  const elegida = opciones.findIndex((o) => o.valor === valor);
  const abierto = pos !== null;

  function abrir() {
    if (disabled || !boton.current) return;
    const r = boton.current.getBoundingClientRect();
    setActivo(Math.max(elegida, 0));
    if (window.matchMedia("(max-width: 639px)").matches) {
      setPos({ hoja: true, left: 0, width: 0, alto: 0 });
      return;
    }
    const debajo = window.innerHeight - r.bottom - 12;
    const arriba = r.top - 12;
    const pedido = Math.min(320, opciones.length * 44 + 12);
    const haciaArriba = debajo < Math.min(pedido, 200) && arriba > debajo;
    // Con un mínimo de 240 px para que las etiquetas largas no se partan en campos angostos.
    const width = Math.min(Math.max(r.width, 240), window.innerWidth - 16);
    setPos({
      hoja: false,
      width,
      left: Math.max(8, Math.min(r.left, window.innerWidth - width - 8)),
      alto: Math.max(120, Math.min(320, haciaArriba ? arriba : debajo)),
      ...(haciaArriba ? { bottom: window.innerHeight - r.top + 6 } : { top: r.bottom + 6 }),
    });
  }

  function cerrar(devolverFoco = true) {
    setPos(null);
    if (devolverFoco) boton.current?.focus();
  }

  function elegir(i: number) {
    const o = opciones[i];
    if (!o) return;
    if (o.valor !== valor) onCambio(o.valor);
    cerrar();
  }

  // Al abrir, el foco pasa a la lista; mientras está abierta, cualquier desplazamiento o cambio de tamaño la cierra.
  useEffect(() => {
    if (!abierto) return;
    lista.current?.focus({ preventScroll: true });
    const alMover = (e: Event) => {
      if (e.target instanceof Node && lista.current?.contains(e.target)) return;
      setPos(null);
    };
    const alCambiarTamano = () => setPos(null);
    window.addEventListener("scroll", alMover, true);
    window.addEventListener("resize", alCambiarTamano);
    return () => {
      window.removeEventListener("scroll", alMover, true);
      window.removeEventListener("resize", alCambiarTamano);
    };
  }, [abierto]);

  // La opción resaltada siempre queda a la vista.
  useEffect(() => {
    if (abierto) document.getElementById(`${idLista}-${activo}`)?.scrollIntoView({ block: "nearest" });
  }, [abierto, activo, idLista]);

  function tecla(e: React.KeyboardEvent) {
    const ultima = opciones.length - 1;
    switch (e.key) {
      case "ArrowDown":
        setActivo((a) => Math.min(a + 1, ultima));
        break;
      case "ArrowUp":
        setActivo((a) => Math.max(a - 1, 0));
        break;
      case "Home":
        setActivo(0);
        break;
      case "End":
        setActivo(ultima);
        break;
      case "Enter":
      case " ":
        elegir(activo);
        break;
      case "Escape":
        e.stopPropagation(); // dentro de una ventana, Escape cierra solo el desplegable
        cerrar();
        break;
      case "Tab":
        cerrar(false);
        return;
      default: {
        if (e.key.length !== 1 || e.ctrlKey || e.metaKey || e.altKey) return;
        const ahora = e.timeStamp; // milisegundos del propio evento
        const buffer = ahora > escrito.current.hasta ? "" : escrito.current.texto;
        escrito.current = { texto: buffer + e.key, hasta: ahora + 700 };
        const i = buscarPorTexto(opciones.map((o) => o.etiqueta), escrito.current.texto, activo);
        if (i >= 0) setActivo(i);
      }
    }
    e.preventDefault();
  }

  const base = chico ? "rounded-lg border border-linea bg-panel px-2 py-1.5 text-xs outline-none focus:ring-4 focus:ring-coral/15" : CAMPO;
  const etiquetaActual = elegida >= 0 ? opciones[elegida].etiqueta : "";
  const titulo = ariaLabel ?? placeholder;

  const items = opciones.map((o, i) => {
    const marcada = i === elegida;
    return (
      <div
        key={o.valor}
        id={`${idLista}-${i}`}
        role="option"
        aria-selected={marcada}
        onClick={() => elegir(i)}
        onPointerMove={() => setActivo(i)}
        className={`flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2 text-[15px] leading-snug ${
          i === activo ? "bg-realce" : ""
        } ${marcada ? "font-semibold" : ""}`}
      >
        <span className="min-w-0 [overflow-wrap:anywhere]">{o.etiqueta}</span>
        {marcada && <Icono nombre="check" className="size-4 shrink-0 text-coral-profundo" />}
      </div>
    );
  });

  return (
    <>
      <button
        ref={boton}
        id={id}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={abierto}
        aria-controls={abierto ? idLista : undefined}
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => (abierto ? cerrar(false) : abrir())}
        onKeyDown={(e) => {
          if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
            e.preventDefault();
            abrir();
          }
        }}
        className={`flex items-center justify-between gap-2 text-left disabled:cursor-not-allowed disabled:opacity-40 ${base} ${className}`}
      >
        <span className={`min-w-0 flex-1 truncate ${etiquetaActual ? "" : "text-suave/70"}`}>{etiquetaActual || placeholder}</span>
        <Icono nombre="abajo" className={`${chico ? "size-3.5" : "size-4"} shrink-0 text-suave transition-transform ${abierto ? "rotate-180" : ""}`} />
      </button>

      {pos &&
        createPortal(
          <div className="fixed inset-0 z-[70]" role="presentation">
            <button
              type="button"
              tabIndex={-1}
              aria-label="Cerrar"
              onClick={() => cerrar()}
              className={`absolute inset-0 animate-[aparecer_.15s_ease-out] ${pos.hoja ? "bg-tinta/55 backdrop-blur-[2px]" : "cursor-default"}`}
            />
            {pos.hoja ? (
              <div className="absolute inset-x-0 bottom-0 animate-[subir_.22s_ease-out] rounded-t-3xl bg-panel p-4 pb-6 shadow-2xl">
                <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-linea" aria-hidden />
                <p className="px-2 pb-2 font-titulo text-base font-bold">{titulo}</p>
                <div
                  ref={lista}
                  id={idLista}
                  role="listbox"
                  tabIndex={-1}
                  aria-label={titulo}
                  aria-activedescendant={`${idLista}-${activo}`}
                  onKeyDown={tecla}
                  className="max-h-[55dvh] overflow-y-auto overscroll-contain outline-none"
                >
                  {items}
                </div>
              </div>
            ) : (
              <div
                ref={lista}
                id={idLista}
                role="listbox"
                tabIndex={-1}
                aria-label={titulo}
                aria-activedescendant={`${idLista}-${activo}`}
                onKeyDown={tecla}
                style={{ left: pos.left, width: pos.width, top: pos.top, bottom: pos.bottom, maxHeight: pos.alto }}
                className="absolute animate-[aparecer_.12s_ease-out] overflow-y-auto overscroll-contain rounded-2xl border border-linea bg-panel p-1.5 shadow-xl outline-none"
              >
                {items}
              </div>
            )}
          </div>,
          document.body,
        )}
    </>
  );
}
