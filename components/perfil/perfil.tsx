"use client";

import { useRef, useState } from "react";
import { useEstudio } from "@/components/proveedor-datos";
import { Escalado, LogoEstudio } from "@/components/piezas/base";
import { PlantillaPost, POST } from "@/components/piezas/post";
import { Boton, CAMPO, Encabezado, Icono, Tarjeta } from "@/components/ui";
import { TIPOGRAFIAS } from "@/lib/marca";
import type { EstiloTono, Estudio, Tipografia } from "@/lib/tipos";

const TONOS: Record<EstiloTono, { nombre: string; ejemplo: string }> = {
  cercano: { nombre: "Cercano", ejemplo: "“Te despidieron. ¿Y ahora?”" },
  formal: { nombre: "Formal", ejemplo: "“Qué debe saber ante un despido.”" },
  didactico: { nombre: "Didáctico", ejemplo: "“Despido: los 4 pasos, uno por uno.”" },
};

const COLORES = [
  { clave: "primario", nombre: "Principal" },
  { clave: "acento", nombre: "Acento" },
  { clave: "fondo", nombre: "Fondo claro" },
] as const;

function Seccion({ titulo, ayuda, children }: { titulo: string; ayuda?: string; children: React.ReactNode }) {
  return (
    <Tarjeta className="p-5 md:p-7">
      <h2 className="text-base font-semibold">{titulo}</h2>
      {ayuda && <p className="mt-1 text-sm text-suave">{ayuda}</p>}
      <div className="mt-5">{children}</div>
    </Tarjeta>
  );
}

function Campo({ etiqueta, children }: { etiqueta: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium">{etiqueta}</span>
      {children}
    </label>
  );
}

function Lista({
  valores,
  onCambio,
  placeholder,
  tono = "neutro",
}: {
  valores: string[];
  onCambio(valores: string[]): void;
  placeholder: string;
  tono?: "neutro" | "prohibido";
}) {
  const [texto, setTexto] = useState("");

  function agregar() {
    const limpio = texto.trim();
    if (limpio && !valores.some((v) => v.toLowerCase() === limpio.toLowerCase())) onCambio([...valores, limpio]);
    setTexto("");
  }

  return (
    <div>
      <ul className="flex flex-wrap gap-2">
        {valores.map((valor) => (
          <li
            key={valor}
            className={`inline-flex items-center gap-1 rounded-full py-1 pl-3 pr-1 text-sm ${
              tono === "prohibido"
                ? "bg-red-100 text-red-900 dark:bg-red-400/15 dark:text-red-200"
                : "bg-realce text-tinta"
            }`}
          >
            {valor}
            <button
              type="button"
              aria-label={`Quitar ${valor}`}
              onClick={() => onCambio(valores.filter((v) => v !== valor))}
              className="grid size-6 place-items-center rounded-full opacity-60 hover:bg-black/10 hover:opacity-100"
            >
              <Icono nombre="cerrar" className="size-3.5" />
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex gap-2">
        <input
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              agregar();
            }
          }}
          placeholder={placeholder}
          className={CAMPO}
        />
        <Boton onClick={agregar} disabled={!texto.trim()} aria-label="Agregar">
          <Icono nombre="mas" className="size-4" />
          <span className="hidden sm:inline">Agregar</span>
        </Boton>
      </div>
    </div>
  );
}

// Achica el logo antes de guardarlo para que entre en el almacenamiento del navegador.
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

function VistaPrevia({ estudio }: { estudio: Estudio }) {
  const { piezas } = useEstudio();
  const pieza = piezas.find((p) => p.formato === "post" && p.estado === "aprobada") ?? piezas[0];
  if (!pieza) return null;
  return (
    <div>
      <p className="mb-3 text-sm font-medium">Así se ven tus piezas</p>
      <Escalado ancho={POST.ancho} alto={POST.alto} className="rounded-2xl border border-linea shadow-sm">
        <PlantillaPost estudio={estudio} pieza={pieza} />
      </Escalado>
      <p className="mt-3 text-xs text-suave">Los cambios de marca se aplican a todas las piezas del calendario.</p>
    </div>
  );
}

export function Perfil() {
  const { listo, estudio, guardarEstudio, restaurar } = useEstudio();
  const archivo = useRef<HTMLInputElement>(null);
  if (!listo || !estudio) return null;

  const cambiar = (cambios: Partial<Estudio>) => guardarEstudio({ ...estudio, ...cambios });
  const simboloOriginal = estudio.id === "quebracho" ? "monograma" : "asterisco";

  return (
    <>
      <Encabezado
        titulo="Perfil del estudio"
        descripcion="La marca, el tono y los temas con los que se arma tu contenido. Los cambios se guardan solos."
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <div className="flex flex-col gap-6">
          <Seccion titulo="Identidad">
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo etiqueta="Nombre del estudio">
                <input
                  className={CAMPO}
                  value={estudio.nombre}
                  onChange={(e) => cambiar({ nombre: e.target.value })}
                />
              </Campo>
              <Campo etiqueta="Bajada">
                <input
                  className={CAMPO}
                  value={estudio.bajada}
                  onChange={(e) => cambiar({ bajada: e.target.value })}
                />
              </Campo>
              <Campo etiqueta="Usuario de Instagram">
                <div className="relative">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-suave">@</span>
                  <input
                    className={`${CAMPO} pl-8`}
                    value={estudio.usuario}
                    onChange={(e) => cambiar({ usuario: e.target.value.replace(/[^\w.]/g, "") })}
                  />
                </div>
              </Campo>
            </div>

            <div className="mt-5">
              <span className="mb-1.5 block text-sm font-medium">Logo</span>
              <div className="flex flex-wrap items-center gap-4">
                <div
                  className="flex h-20 min-w-48 items-center justify-center rounded-xl px-5"
                  style={{ background: estudio.colores.primario, fontFamily: TIPOGRAFIAS[estudio.tipografia].familia }}
                >
                  <LogoEstudio estudio={estudio} alto={36} color="#fff" />
                </div>
                <div className="flex flex-wrap gap-2">
                  <input
                    ref={archivo}
                    type="file"
                    accept="image/png,image/jpeg,image/svg+xml,image/webp"
                    className="hidden"
                    onChange={async (e) => {
                      const elegido = e.target.files?.[0];
                      e.target.value = "";
                      if (elegido) cambiar({ logo: { tipo: "imagen", src: await leerLogo(elegido) } });
                    }}
                  />
                  <Boton onClick={() => archivo.current?.click()}>
                    <Icono nombre="subir" className="size-4" />
                    Subir logo
                  </Boton>
                  {estudio.logo.tipo === "imagen" && (
                    <Boton variante="sutil" onClick={() => cambiar({ logo: { tipo: "simbolo", simbolo: simboloOriginal } })}>
                      Volver al logo de ejemplo
                    </Boton>
                  )}
                </div>
              </div>
              <p className="mt-2 text-xs text-suave">
                Mejor en PNG con fondo transparente y en color claro, porque se usa sobre el color principal.
              </p>
            </div>
          </Seccion>

          <div className="lg:hidden">
            <VistaPrevia estudio={estudio} />
          </div>

          <Seccion titulo="Marca" ayuda="Los colores y la tipografía que llevan las piezas.">
            <div className="grid gap-3 sm:grid-cols-3">
              {COLORES.map(({ clave, nombre }) => (
                <label
                  key={clave}
                  className="flex cursor-pointer items-center gap-3 rounded-xl border border-linea p-2.5 transition hover:bg-realce"
                >
                  <span
                    className="relative size-10 shrink-0 overflow-hidden rounded-lg border border-black/10"
                    style={{ background: estudio.colores[clave] }}
                  >
                    <input
                      type="color"
                      value={estudio.colores[clave]}
                      onChange={(e) => cambiar({ colores: { ...estudio.colores, [clave]: e.target.value } })}
                      className="absolute inset-0 size-full cursor-pointer opacity-0"
                    />
                  </span>
                  <span>
                    <span className="block text-sm font-medium">{nombre}</span>
                    <span className="block text-xs uppercase text-suave">{estudio.colores[clave]}</span>
                  </span>
                </label>
              ))}
            </div>

            <span className="mb-1.5 mt-6 block text-sm font-medium">Tipografía</span>
            <div className="grid gap-3 sm:grid-cols-3">
              {(Object.keys(TIPOGRAFIAS) as Tipografia[]).map((clave) => {
                const activa = estudio.tipografia === clave;
                return (
                  <button
                    key={clave}
                    type="button"
                    aria-pressed={activa}
                    onClick={() => cambiar({ tipografia: clave })}
                    className={`rounded-xl border p-3.5 text-left transition ${
                      activa ? "border-tinta bg-realce" : "border-linea hover:bg-realce"
                    }`}
                  >
                    <span className="block text-2xl font-semibold" style={{ fontFamily: TIPOGRAFIAS[clave].familia }}>
                      Aa
                    </span>
                    <span className="mt-1 block text-sm text-suave">{TIPOGRAFIAS[clave].nombre}</span>
                  </button>
                );
              })}
            </div>
          </Seccion>

          <Seccion titulo="Tono" ayuda="Cómo le habla el estudio a quien lo lee.">
            <div className="grid gap-3 sm:grid-cols-3">
              {(Object.keys(TONOS) as EstiloTono[]).map((clave) => {
                const activo = estudio.tono.estilo === clave;
                return (
                  <button
                    key={clave}
                    type="button"
                    aria-pressed={activo}
                    onClick={() => cambiar({ tono: { ...estudio.tono, estilo: clave } })}
                    className={`rounded-xl border p-3.5 text-left transition ${
                      activo ? "border-tinta bg-realce" : "border-linea hover:bg-realce"
                    }`}
                  >
                    <span className="block text-sm font-semibold">{TONOS[clave].nombre}</span>
                    <span className="mt-1 block text-sm text-suave">{TONOS[clave].ejemplo}</span>
                  </button>
                );
              })}
            </div>
            <div className="mt-4">
              <Campo etiqueta="Indicaciones de estilo">
                <textarea
                  rows={2}
                  className={CAMPO}
                  value={estudio.tono.notas}
                  onChange={(e) => cambiar({ tono: { ...estudio.tono, notas: e.target.value } })}
                />
              </Campo>
            </div>
          </Seccion>

          <Seccion titulo="Áreas de práctica">
            <Lista valores={estudio.areas} onCambio={(areas) => cambiar({ areas })} placeholder="Sumar un área" />
          </Seccion>

          <Seccion titulo="Temas permitidos" ayuda="Temas generales y educativos sobre los que se puede publicar.">
            <Lista
              valores={estudio.temasPermitidos}
              onCambio={(temasPermitidos) => cambiar({ temasPermitidos })}
              placeholder="Sumar un tema"
            />
          </Seccion>

          <Seccion titulo="Temas prohibidos" ayuda="Nunca se genera contenido sobre estos temas.">
            <Lista
              valores={estudio.temasProhibidos}
              onCambio={(temasProhibidos) => cambiar({ temasProhibidos })}
              placeholder="Sumar un tema que no se toca"
              tono="prohibido"
            />
          </Seccion>

          <Seccion titulo="Datos de la demo" ayuda="Vuelve los dos estudios, el calendario y el historial al estado inicial.">
            <Boton onClick={() => restaurar()}>Restaurar datos de ejemplo</Boton>
          </Seccion>
        </div>

        <aside className="sticky top-10 hidden lg:block">
          <VistaPrevia estudio={estudio} />
        </aside>
      </div>
    </>
  );
}
