"use client";

import { useState } from "react";
import { useEstudio } from "@/components/proveedor-datos";
import { Boton, Icono } from "@/components/ui";
import { generarMedio } from "@/lib/medios";
import type { Pieza } from "@/lib/tipos";

// Los fondos creados con IA se guardan con este prefijo en el nombre del archivo.
export const esFondoIA = (url?: string) => Boolean(url && url.includes("/ia-"));

// Acciones con IA sobre una pieza (plan Imparable):
//   reel          → anima el fondo en un clip; el título y el logo se superponen al descargarlo.
//   foto propia   → mejora la luz y el color de la foto, sin cambiar lo que muestra.
// Se monta solo cuando el servicio de imágenes está conectado.
export function MediosDeLaPieza({ pieza }: { pieza: Pieza }) {
  const { estudio, piezas, guardarPieza } = useEstudio();
  const [trabajando, setTrabajando] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  const reel = pieza.formato === "reel";
  const conFotoPropia = Boolean(pieza.contenido.imagen) && !esFondoIA(pieza.contenido.imagen);
  if (!estudio || (!reel && !conFotoPropia)) return null;

  const viva = () => piezas.find((p) => p.id === pieza.id) ?? pieza;
  const pedido = { cuentaId: estudio.id, tema: pieza.tema, formato: pieza.formato, rubro: estudio.rubro, colores: estudio.colores };

  async function mejorar() {
    const imagen = pieza.contenido.imagen;
    if (!imagen || trabajando) return;
    setAviso(null);
    setTrabajando("Mejorando tu foto…");
    const r = await generarMedio({ ...pedido, tipo: "edicion", url: imagen });
    setTrabajando(null);
    if (!r.ok) return setAviso(r.aviso || "No pudimos mejorar la foto. Quedó la original.");
    guardarPieza({ ...viva(), contenido: { ...viva().contenido, imagen: r.url } }, "editada", "Foto mejorada con IA");
    setAviso("Listo, mejoramos tu foto.");
  }

  // Si la pieza no tiene fondo, primero se crea y después se anima.
  async function animar() {
    if (trabajando) return;
    setAviso(null);
    let imagen = pieza.contenido.imagen;
    try {
      if (!imagen) {
        setTrabajando("Creando el fondo…");
        const f = await generarMedio({ ...pedido, tipo: "imagen" });
        if (!f.ok) return setAviso(f.aviso || "No pudimos crear el fondo.");
        imagen = f.url;
        guardarPieza({ ...viva(), contenido: { ...viva().contenido, imagen } }, "editada", "Fondo creado con IA");
      }
      setTrabajando("Animando el fondo… puede tardar un par de minutos");
      const v = await generarMedio({ ...pedido, tipo: "video", url: imagen, segundos: 10 });
      if (!v.ok) return setAviso(v.aviso || "No pudimos animar el fondo.");
      guardarPieza({ ...viva(), contenido: { ...viva().contenido, imagen, video: v.url } }, "editada", "Fondo animado con IA");
      setAviso("Listo: tu reel ya tiene el fondo animado. Se usa al descargarlo.");
    } finally {
      setTrabajando(null);
    }
  }

  return (
    <div className="rounded-2xl border border-linea p-3.5">
      <p className="text-sm font-semibold">{reel ? "Dale movimiento a tu reel" : "Mejorá tu foto"}</p>
      <p className="mt-0.5 text-[13px] leading-snug text-suave">
        {reel
          ? pieza.contenido.video
            ? "Tu reel ya tiene el fondo animado. El título y el logo se suman al descargarlo."
            : "Animamos el fondo con IA y encima van tu título y tu logo. Tarda un par de minutos."
          : "Corregimos la luz y el color de tu foto, sin cambiar lo que muestra."}
      </p>
      <div className="mt-2.5 flex flex-wrap gap-2">
        {reel && (
          <Boton onClick={() => void animar()} disabled={!!trabajando}>
            <Icono nombre="play" className="size-4" />
            {pieza.contenido.video ? "Animarlo de nuevo" : "Animar el fondo"}
          </Boton>
        )}
        {conFotoPropia && (
          <Boton onClick={() => void mejorar()} disabled={!!trabajando}>
            <Icono nombre="foto" className="size-4" />
            Mejorar la foto con IA
          </Boton>
        )}
      </div>
      {trabajando && (
        <p className="mt-2 flex items-center gap-2 text-sm text-suave" role="status">
          <span className="size-2 shrink-0 animate-pulse rounded-full bg-coral" />
          {trabajando}
        </p>
      )}
      {aviso && !trabajando && <p className="mt-2 text-sm">{aviso}</p>}
    </div>
  );
}
