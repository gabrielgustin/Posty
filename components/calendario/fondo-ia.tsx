"use client";

import { useState } from "react";
import { useEstudio } from "@/components/proveedor-datos";
import { Boton, CAMPO, Icono } from "@/components/ui";
import { contenidoConFondoIA } from "@/lib/fondos/diseno";
import { crearFondoIA } from "@/lib/medios";
import type { Contenido, Pieza } from "@/lib/tipos";

// "Fondo con IA" (plan Imparable): se describe el fondo en una frase, el servidor lo crea y lo revisa, y
// queda de portada. Se guarda igual que una foto propia (`imagen`) más el diseño con cómo se pidió.
// Se monta solo cuando el servicio está conectado (misma regla que el reel animado).
export function FondoIAPieza({ pieza }: { pieza: Pieza }) {
  const { estudio, piezas, guardarPieza, real } = useEstudio();
  const [descripcion, setDescripcion] = useState("");
  const [creando, setCreando] = useState(false);
  const [aviso, setAviso] = useState<{ texto: string; error: boolean } | null>(null);
  const [quedan, setQuedan] = useState<number | null>(null);
  // Portada que tenía la pieza antes del último fondo creado; vale mientras el panel está abierto.
  const [anterior, setAnterior] = useState<{ piezaId: string; imagen?: string; diseno?: Contenido["diseno"] } | null>(null);

  if (!estudio) return null;
  const viva = piezas.find((p) => p.id === pieza.id) ?? pieza;
  const fondo = viva.contenido.diseno?.fondo;
  const activo = fondo?.tipo === "ia" && viva.contenido.imagen === fondo.src ? fondo : null;
  const puedeVolver = anterior?.piezaId === pieza.id && activo !== null;

  async function crear() {
    if (creando || !estudio) return;
    if (!real) return setAviso({ texto: "El fondo con IA está disponible con tu cuenta.", error: false });
    const texto = descripcion.trim();
    if (!texto) return setAviso({ texto: "Contanos cómo querés el fondo.", error: true });
    setCreando(true);
    setAviso(null);
    try {
      const r = await crearFondoIA(estudio.id, viva.id, viva.formato, texto, {
        rubro: estudio.rubro ?? "",
        colores: [estudio.colores.primario, estudio.colores.secundario, estudio.colores.acento],
      });
      if (!r.ok) return setAviso({ texto: r.aviso || "No pudimos armar el fondo. Probá de nuevo.", error: true });
      setQuedan(Math.max(0, r.fondo.tope - r.fondo.usados));
      const contenido = await contenidoConFondoIA(viva, estudio, r.fondo);
      // Si ya había uno de IA, "volver" lleva al que estaba antes de ese, no al intermedio.
      if (!activo) setAnterior({ piezaId: viva.id, imagen: viva.contenido.imagen, diseno: viva.contenido.diseno });
      guardarPieza({ ...viva, contenido }, "editada", "Fondo creado con IA");
      setDescripcion("");
      setAviso({ texto: "Listo: el fondo ya está en la portada. Si no te convence, volvé al anterior o probá con otra descripción.", error: false });
    } catch {
      setAviso({ texto: "No pudimos armar el fondo. Probá de nuevo.", error: true });
    } finally {
      setCreando(false);
    }
  }

  function volver() {
    const previo = anterior;
    if (!previo || previo.piezaId !== viva.id) return;
    const { imagen: _i, diseno: _d, ...resto } = viva.contenido;
    void _i;
    void _d;
    guardarPieza(
      { ...viva, contenido: { ...resto, ...(previo.imagen ? { imagen: previo.imagen } : {}), ...(previo.diseno ? { diseno: previo.diseno } : {}) } },
      "editada",
      "Volvió al fondo anterior",
    );
    setAnterior(null);
    setAviso({ texto: "Volvimos al fondo anterior.", error: false });
  }

  return (
    <section className="mt-7">
      <h3 className="text-sm font-semibold">Fondo con IA</h3>
      <p className="mt-1 text-xs text-suave">Contanos cómo lo imaginás y te creamos un fondo para la portada, con tus colores. Sin texto ni caras.</p>
      {activo && (
        <div className="mt-3 flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={activo.src} alt="" className="size-16 rounded-xl border border-tinta object-cover ring-2 ring-tinta/30" />
          <p className="text-sm">Este es el fondo de la portada ahora.</p>
        </div>
      )}
      <label className="mt-3 block">
        <span className="mb-1.5 block text-xs text-suave">Cómo querés el fondo</span>
        <input
          className={CAMPO}
          value={descripcion}
          maxLength={300}
          disabled={creando}
          placeholder="Ej.: un escritorio de madera con luz de mañana"
          onChange={(e) => setDescripcion(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && void crear()}
        />
      </label>
      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        <Boton variante="primario" onClick={() => void crear()} disabled={creando}>
          <Icono nombre="foto" className="size-4" />
          {activo ? "Crear otro fondo" : "Crear fondo"}
        </Boton>
        {puedeVolver && (
          <Boton onClick={volver} disabled={creando}>
            Volver al fondo anterior
          </Boton>
        )}
        {quedan !== null && <span className="text-xs text-suave">Te quedan {quedan} este mes</span>}
      </div>
      {creando && (
        <p className="mt-2.5 flex items-center gap-2 text-sm text-suave" role="status">
          <span className="size-2 shrink-0 animate-pulse rounded-full bg-coral" />
          Creando el fondo… y revisándolo. Puede tardar un minuto.
        </p>
      )}
      <p aria-live="polite" className={`mt-2.5 min-h-5 text-sm ${aviso?.error ? "text-red-600" : "text-suave"}`}>
        {aviso?.texto}
      </p>
    </section>
  );
}
