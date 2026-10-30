"use client";

import { useRef, useState } from "react";
import { LogoEstudio } from "@/components/piezas/base";
import { Boton, Icono } from "@/components/ui";
import { logoSinFondoBlanco, useInfoLogo } from "@/lib/logo-cliente";
import type { Estudio } from "@/lib/tipos";

// Achica el logo a 480 px y lo pasa a PNG (conserva la transparencia).
function leerLogo(archivo: File): Promise<string> {
  return new Promise((resolver, rechazar) => {
    const imagen = new Image();
    imagen.onload = () => {
      const escala = Math.min(1, 480 / Math.max(imagen.width, imagen.height));
      const lienzo = document.createElement("canvas");
      lienzo.width = Math.round(imagen.width * escala);
      lienzo.height = Math.round(imagen.height * escala);
      lienzo.getContext("2d")!.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
      URL.revokeObjectURL(imagen.src);
      resolver(lienzo.toDataURL("image/png"));
    };
    imagen.onerror = rechazar;
    imagen.src = URL.createObjectURL(archivo);
  });
}

// Logo de la marca: se sube, se ve sobre dos fondos y se avisa si no va a lucir bien (recuadro blanco o poco contraste).
export function LogoDeLaMarca({ estudio, onCambiar }: { estudio: Estudio; onCambiar(cambios: Partial<Estudio>): void }) {
  const archivo = useRef<HTMLInputElement>(null);
  const [trabajando, setTrabajando] = useState(false);
  const [error, setError] = useState("");
  const src = estudio.logo.tipo === "imagen" ? estudio.logo.src : "";
  const info = useInfoLogo(src);

  async function quitarFondo() {
    setTrabajando(true);
    setError("");
    const nuevo = await logoSinFondoBlanco(src);
    setTrabajando(false);
    if (!nuevo) return setError("No pudimos quitar el fondo. Probá subiendo un PNG sin fondo.");
    onCambiar({ logo: { tipo: "imagen", src: nuevo } });
  }

  return (
    <div>
      <span className="mb-1.5 block text-sm font-medium">Logo</span>
      <div className="grid gap-2.5 sm:grid-cols-2">
        <div>
          <div className="flex h-20 items-center justify-center rounded-xl px-5" style={{ background: estudio.colores.primario }}>
            <LogoEstudio estudio={estudio} alto={36} color="#fff" sobre={estudio.colores.primario} />
          </div>
          <p className="mt-1 text-xs text-suave">Sobre tu color principal</p>
        </div>
        <div>
          <div className="flex h-20 items-center justify-center rounded-xl border border-linea px-5" style={{ background: estudio.colores.fondo }}>
            <LogoEstudio estudio={estudio} alto={36} color={estudio.colores.primario} sobre={estudio.colores.fondo} />
          </div>
          <p className="mt-1 text-xs text-suave">Sobre tu fondo claro</p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <input
          ref={archivo}
          type="file"
          accept="image/png,image/jpeg,image/svg+xml,image/webp"
          className="hidden"
          onChange={async (e) => {
            const elegido = e.target.files?.[0];
            e.target.value = "";
            setError("");
            if (elegido) onCambiar({ logo: { tipo: "imagen", src: await leerLogo(elegido) } });
          }}
        />
        <Boton onClick={() => archivo.current?.click()}>
          <Icono nombre="subir" className="size-4" />
          Subir logo
        </Boton>
        {src && (
          <Boton variante="sutil" onClick={() => onCambiar({ logo: { tipo: "simbolo", simbolo: "asterisco" } })}>
            Eliminar
          </Boton>
        )}
      </div>

      {src && info?.fondoBlanco && (
        <div role="status" className="mt-3 rounded-xl bg-realce px-4 py-3 text-sm">
          <p className="font-semibold">Tu logo tiene un recuadro blanco</p>
          <p className="mt-1 text-suave">
            Sobre los colores de tu marca se ve como una calcomanía. Lo ideal es subir un PNG sin fondo; mientras tanto, en las piezas lo ponemos sobre una
            placa clara para que se vea prolijo. También podés probar quitar el blanco de los bordes.
          </p>
          <div className="mt-2.5">
            <Boton onClick={() => void quitarFondo()} disabled={trabajando}>
              {trabajando ? "Quitando el fondo…" : "Quitar el fondo blanco"}
            </Boton>
          </div>
        </div>
      )}
      {src && info && !info.fondoBlanco && !info.transparente && (
        <p role="status" className="mt-3 rounded-xl bg-realce px-4 py-3 text-sm text-suave">
          Tu logo no tiene partes transparentes. Si sobre algún color se ve con un fondo, subí un PNG sin fondo.
        </p>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm text-tinta">
          {error}
        </p>
      )}
      <p className="mt-2 text-xs text-suave">
        Para un resultado profesional, subí un <strong>PNG sin fondo</strong> (transparente), lo más grande posible y con buen contraste sobre tus colores. Si
        no contrasta, las piezas lo ponen sobre una placa clara.
      </p>
    </div>
  );
}
