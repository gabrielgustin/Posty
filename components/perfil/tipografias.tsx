"use client";

import { useRef, useState } from "react";
import { FuentesPropias } from "@/components/piezas/base";
import { Boton, Icono } from "@/components/ui";
import {
  claveDePropia,
  EXTENSIONES_FUENTE,
  extensionValida,
  familiaDePropia,
  fuenteValida,
  MAX_BYTES_FUENTE,
  MAX_FUENTES_PROPIAS,
  nombreDeArchivo,
  type FuentePropia,
} from "@/lib/fuentes-propias";
import { claveDeGoogle, familiaDeGoogle, googleDe, limpiarNombre, MAX_FUENTES_GOOGLE, nombreGoogleValido } from "@/lib/fuentes-google";
import { nuevoId } from "@/lib/texto";
import type { Estudio } from "@/lib/tipos";

const base64 = (buffer: ArrayBuffer) => {
  let s = "";
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};

// Tipografías de la empresa: el cliente sube el archivo de su fuente y después la elige para títulos o textos.
export function TipografiasPropias({ estudio, onCambiar }: { estudio: Estudio; onCambiar(cambios: Partial<Estudio>): void }) {
  const archivo = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const [trabajando, setTrabajando] = useState(false);
  const propias = (estudio.fuentesPropias ?? []).filter(fuenteValida);
  const enUso = (f: FuentePropia) => [estudio.tipografia, estudio.tipografiaTexto].includes(claveDePropia(f.id));

  async function subir(elegido: File) {
    setError("");
    const ext = extensionValida(elegido.name);
    if (!ext) return setError(`Subí un archivo de tipografía (${EXTENSIONES_FUENTE.map((e) => `.${e}`).join(", ")}).`);
    if (elegido.size > MAX_BYTES_FUENTE)
      return setError("El archivo pesa demasiado (máximo 250 KB). Probá con la versión .woff2, que es la más liviana.");
    if (propias.length >= MAX_FUENTES_PROPIAS) return setError(`Llegaste al máximo de ${MAX_FUENTES_PROPIAS} tipografías. Quitá una para sumar otra.`);
    setTrabajando(true);
    try {
      const buffer = await elegido.arrayBuffer();
      const id = nuevoId("f").replace(/[^a-z0-9]/g, "").slice(-10).padStart(4, "0");
      // Se comprueba que el navegador pueda leerla: un archivo que no es una tipografía se rechaza.
      const prueba = new FontFace(`prueba-${id}`, buffer);
      await prueba.load();
      const nueva: FuentePropia = { id, nombre: nombreDeArchivo(elegido.name), datos: `data:font/${ext};base64,${base64(buffer)}` };
      if (!fuenteValida(nueva)) return setError("No pudimos usar ese archivo. Probá con otro.");
      onCambiar({ fuentesPropias: [...propias, nueva] });
    } catch {
      setError("Ese archivo no parece una tipografía válida. Probá con otro (.woff2, .woff, .ttf u .otf).");
    } finally {
      setTrabajando(false);
    }
  }

  return (
    <div className="rounded-2xl border border-dashed border-linea p-4">
      <FuentesPropias estudio={estudio} />
      <p className="text-sm font-semibold">La tipografía de tu empresa</p>
      <p className="mt-1 text-xs text-suave">
        Subí el archivo de la fuente de tu marca ({EXTENSIONES_FUENTE.map((e) => `.${e}`).join(", ")}, hasta 250 KB) y después elegila para los títulos o los textos.
        Asegurate de tener la licencia para usarla.
      </p>
      {propias.length > 0 && (
        <ul className="mt-3 flex flex-col gap-2">
          {propias.map((f) => (
            <li key={f.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-realce px-3 py-2">
              <span className="min-w-0 flex-1 truncate text-lg" style={{ fontFamily: `"${familiaDePropia(f.id)}", system-ui, sans-serif` }}>
                {f.nombre}
              </span>
              <Boton
                variante="sutil"
                disabled={enUso(f)}
                title={enUso(f) ? "Está en uso: elegí otra tipografía antes de quitarla" : undefined}
                aria-label={`Quitar ${f.nombre}`}
                onClick={() => onCambiar({ fuentesPropias: propias.filter((x) => x.id !== f.id) })}
              >
                Quitar
              </Boton>
            </li>
          ))}
        </ul>
      )}
      <input
        ref={archivo}
        type="file"
        accept=".woff2,.woff,.ttf,.otf"
        className="hidden"
        onChange={(e) => {
          const elegido = e.target.files?.[0];
          e.target.value = "";
          if (elegido) void subir(elegido);
        }}
      />
      <div className="mt-3">
        <Boton onClick={() => archivo.current?.click()} disabled={trabajando}>
          <Icono nombre="subir" className="size-4" />
          {trabajando ? "Cargando…" : "Subir tipografía"}
        </Boton>
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-tinta">
          {error}
        </p>
      )}
    </div>
  );
}

const enlaceCss = (nombre: string) => `/api/fuentes?familia=${encodeURIComponent(nombre)}`;

// Carga en la pantalla las tipografías de Google de la marca (para verlas escritas en su propia letra en los selectores).
export function FuentesGoogleDelPerfil({ estudio }: { estudio: Estudio }) {
  return (
    <>
      {googleDe(estudio).map((n) => (
        <link key={n} rel="stylesheet" href={enlaceCss(n)} precedence="fuentes" />
      ))}
    </>
  );
}

// Tipografías de Google Fonts: se busca por nombre, se ve una muestra y se suma a las de la marca.
export function TipografiasGoogle({ estudio, onCambiar }: { estudio: Estudio; onCambiar(cambios: Partial<Estudio>): void }) {
  const [texto, setTexto] = useState("");
  const [vista, setVista] = useState<string | null>(null);
  const [probando, setProbando] = useState(false);
  const [error, setError] = useState("");
  const propias = googleDe(estudio);
  const enUso = (n: string) => [estudio.tipografia, estudio.tipografiaTexto].includes(claveDeGoogle(n));

  async function probar(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setVista(null);
    const nombre = limpiarNombre(texto);
    if (!nombreGoogleValido(nombre)) return setError("Escribí solo el nombre de la tipografía, por ejemplo Playfair Display.");
    setProbando(true);
    const r = await fetch(enlaceCss(nombre)).catch(() => null);
    setProbando(false);
    if (!r?.ok) return setError("No la encontramos en Google Fonts. Revisá cómo se escribe.");
    setVista(nombre);
  }

  function sumar(nombre: string) {
    if (propias.includes(nombre)) return setError("Ya la tenés entre tus tipografías.");
    if (propias.length >= MAX_FUENTES_GOOGLE) return setError(`Llegaste al máximo de ${MAX_FUENTES_GOOGLE}. Quitá una para sumar otra.`);
    onCambiar({ tipografiasGoogle: [...propias, nombre] });
    setVista(null);
    setTexto("");
    setError("");
  }

  return (
    <div className="rounded-2xl border border-dashed border-linea p-4">
      <FuentesGoogleDelPerfil estudio={estudio} />
      <p className="text-sm font-semibold">Buscar en Google Fonts</p>
      <p className="mt-1 text-xs text-suave">
        Escribí el nombre de una tipografía de{" "}
        <a href="https://fonts.google.com" target="_blank" rel="noreferrer" className="underline underline-offset-2">
          Google Fonts
        </a>{" "}
        (gratis) y la sumamos para tus piezas. Hasta {MAX_FUENTES_GOOGLE}.
      </p>
      <form className="mt-3 flex gap-2" onSubmit={probar}>
        <input
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          maxLength={40}
          aria-label="Nombre de la tipografía"
          placeholder="Por ejemplo: Playfair Display"
          className="min-h-11 min-w-0 flex-1 rounded-xl border border-linea bg-panel px-3.5 py-2.5 text-[15px] outline-none focus:border-coral-profundo/60 focus:ring-4 focus:ring-coral/15"
        />
        <Boton type="submit" disabled={!texto.trim() || probando}>
          {probando ? "Buscando…" : "Probar"}
        </Boton>
      </form>
      {vista && (
        <div className="mt-3 rounded-xl bg-realce p-3">
          <link rel="stylesheet" href={enlaceCss(vista)} precedence="fuentes" />
          <p className="truncate text-2xl font-bold" style={{ fontFamily: familiaDeGoogle(vista) }}>
            {estudio.nombre || vista}
          </p>
          <p className="mt-1 text-sm" style={{ fontFamily: familiaDeGoogle(vista) }}>
            Así se ven tus textos en {vista}. Consultá antes de firmar.
          </p>
          <div className="mt-2.5">
            <Boton variante="primario" onClick={() => sumar(vista)}>
              Sumar a mis tipografías
            </Boton>
          </div>
        </div>
      )}
      {propias.length > 0 && (
        <ul className="mt-3 flex flex-col gap-2">
          {propias.map((n) => (
            <li key={n} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-realce px-3 py-2">
              <span className="min-w-0 flex-1 truncate text-lg" style={{ fontFamily: familiaDeGoogle(n) }}>
                {n}
              </span>
              <Boton
                variante="sutil"
                disabled={enUso(n)}
                title={enUso(n) ? "Está en uso: elegí otra tipografía antes de quitarla" : undefined}
                aria-label={`Quitar ${n}`}
                onClick={() => onCambiar({ tipografiasGoogle: propias.filter((x) => x !== n) })}
              >
                Quitar
              </Boton>
            </li>
          ))}
        </ul>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm text-tinta">
          {error}
        </p>
      )}
    </div>
  );
}
