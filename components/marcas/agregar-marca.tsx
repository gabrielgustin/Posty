"use client";

import Link from "next/link";
import { useState } from "react";
import { useEstudio } from "@/components/proveedor-datos";
import { WHATSAPP } from "@/components/landing/contenido";
import { Boton, CAMPO, Encabezado, Tarjeta } from "@/components/ui";
import { armarEstudio, DATOS_VACIOS, PALETAS, slugLibre } from "@/lib/alta";
import { repositorio } from "@/lib/datos";
import { RUBROS } from "@/lib/tipos";
import { cupoDeMarcas } from "./cupo";

const ETIQUETA = "mb-1.5 block text-sm font-medium";

// Formulario corto para sumar una marca al plan Multimarcas. El resto del perfil
// (voz, público, temas) se completa después, desde el Perfil de la marca nueva.
export function AgregarMarca() {
  const { listo, estudio, estudios } = useEstudio();
  const [nombre, setNombre] = useState("");
  const [rubro, setRubro] = useState("");
  const [areas, setAreas] = useState("");
  const [paleta, setPaleta] = useState(PALETAS[0].id);
  const [error, setError] = useState("");
  const [guardando, setGuardando] = useState(false);

  if (!listo || !estudio) return null;

  const cupo = cupoDeMarcas(estudio, estudios);
  const volver = (
    <Link href={`/${estudio.slug}/perfil`} className="toque text-sm font-medium text-suave underline underline-offset-4">
      Volver al panel
    </Link>
  );

  if (!estudio.marcasContratadas) {
    return (
      <>
        <Encabezado titulo="Agregar marca" descripcion="Esta opción es del plan Multimarcas." />
        {volver}
      </>
    );
  }

  if (cupo.completo) {
    const mensaje = `Hola, tengo el plan Multimarcas con ${cupo.incluidas} marcas y quiero sumar más.`;
    return (
      <>
        <Encabezado
          titulo="Agregar marca"
          descripcion={`Tu plan incluye ${cupo.incluidas} marcas y ya las usás todas. Escribinos para sumar más.`}
        />
        <div className="flex flex-wrap items-center gap-4">
          {WHATSAPP && (
            <a
              href={`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(mensaje)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-coral px-5 font-titulo text-sm font-bold text-sobre-coral hover:brightness-95"
            >
              Escribinos por WhatsApp
            </a>
          )}
          {volver}
        </div>
      </>
    );
  }

  async function crear(e: React.FormEvent) {
    e.preventDefault();
    if (!estudio || guardando) return;
    if (nombre.trim().length < 2) return setError("Contanos cómo se llama la marca.");
    if (!rubro) return setError("Elegí a qué se dedica.");
    setError("");
    setGuardando(true);
    try {
      const slug = slugLibre(nombre, estudios.map((x) => x.slug));
      const marca = armarEstudio(
        {
          ...DATOS_VACIOS,
          plan: estudio.plan,
          nombre,
          rubro,
          paleta,
          trato: estudio.voz.trato,
          email: estudio.contacto.email,
          whatsapp: estudio.contacto.whatsapp,
        },
        slug,
      );
      const lista = areas
        .split(/[,\n]/)
        .map((a) => a.trim())
        .filter(Boolean);
      if (lista.length) marca.areas = lista;
      const nuevo = await repositorio.agregarMarca(estudio.id, marca);
      // Recarga completa: así el panel vuelve a leer todas las marcas, incluida la nueva.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.href =`/${nuevo}/perfil`;
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "No pudimos crear la marca. Probá de nuevo.");
      setGuardando(false);
    }
  }

  return (
    <>
      <Encabezado
        titulo="Agregar marca"
        descripcion={`Es la marca ${cupo.usadas + 1} de ${cupo.incluidas} de tu plan. Lo demás lo completás después desde su Perfil.`}
      />
      <form onSubmit={crear} noValidate className="max-w-2xl space-y-6">
        <Tarjeta className="space-y-5 p-5">
          <div>
            <label htmlFor="marca-nombre" className={ETIQUETA}>
              Nombre de la marca
            </label>
            <input
              id="marca-nombre"
              className={CAMPO}
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Ej.: Lumbre"
              autoFocus
            />
          </div>
          <div>
            <label htmlFor="marca-rubro" className={ETIQUETA}>
              ¿A qué se dedica?
            </label>
            <select id="marca-rubro" className={CAMPO} value={rubro} onChange={(e) => setRubro(e.target.value)}>
              <option value="">Elegí un rubro</option>
              {RUBROS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="marca-areas" className={ETIQUETA}>
              Áreas o servicios <span className="font-normal text-suave">(opcional, separados por coma)</span>
            </label>
            <input
              id="marca-areas"
              className={CAMPO}
              value={areas}
              onChange={(e) => setAreas(e.target.value)}
              placeholder="Ej.: Limpieza, Blanqueamiento, Ortodoncia"
            />
          </div>
        </Tarjeta>

        <fieldset>
          <legend className={ETIQUETA}>Colores y tipografía</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {PALETAS.map((p) => {
              const activa = p.id === paleta;
              return (
                <label
                  key={p.id}
                  className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition ${
                    activa ? "border-tinta bg-realce" : "border-linea bg-panel hover:bg-realce/60"
                  }`}
                >
                  <input
                    type="radio"
                    name="paleta"
                    value={p.id}
                    checked={activa}
                    onChange={() => setPaleta(p.id)}
                    className="sr-only"
                  />
                  <span className="flex shrink-0 overflow-hidden rounded-lg border border-linea">
                    {[p.colores.primario, p.colores.secundario, p.colores.acento, p.colores.fondo].map((c) => (
                      <span key={c} className="block h-9 w-5" style={{ background: c }} />
                    ))}
                  </span>
                  <span className="text-sm font-semibold">{p.nombre}</span>
                </label>
              );
            })}
          </div>
          <p className="mt-2 text-xs text-suave">Después podés cambiar cada color y la tipografía desde el Perfil.</p>
        </fieldset>

        {error && (
          <p role="alert" className="text-sm font-medium text-red-700 dark:text-red-400">
            {error}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-4">
          <Boton type="submit" variante="primario" disabled={guardando}>
            {guardando ? "Creando…" : "Crear marca"}
          </Boton>
          {volver}
        </div>
      </form>
    </>
  );
}
