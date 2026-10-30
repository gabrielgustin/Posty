"use client";

import { useEffect, useId, useRef, useState } from "react";
import { usePlataforma } from "@/components/plataforma";
import { Boton, Icono, Tarjeta } from "@/components/ui";
import { leerMiSitio } from "@/lib/ia/cliente";
import type { PropuestasSitio } from "@/lib/ia/sitio/extraer";
import { conNombre } from "@/lib/plataforma";
import type { Estudio } from "@/lib/tipos";

// Aviso rápido: la dirección completa se valida en el servidor (que además bloquea direcciones privadas).
const pareceWeb = (w: string) =>
  /^(https?:\/\/)?[^\s/.]+(\.[^\s/.]+)+(\/\S*)?$/i.test(w.trim());
const norm = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase();
const sumar = (actuales: string[], nuevos: string[], tope = Infinity) => {
  const vistos = new Set(actuales.map(norm));
  const salida = [...actuales];
  for (const n of nuevos)
    if (!vistos.has(norm(n)) && salida.length < tope) {
      vistos.add(norm(n));
      salida.push(n);
    }
  return salida;
};

type Lista =
  | "areas"
  | "diferenciales"
  | "preguntas"
  | "proceso"
  | "errores"
  | "datos"
  | "ideas";
const GRUPOS: [Lista, string][] = [
  ["areas", "Servicios"],
  ["diferenciales", "Diferenciales"],
  ["preguntas", "Preguntas de tus clientes"],
  ["proceso", "Cómo trabajás"],
  ["errores", "Errores comunes"],
  ["datos", "Datos"],
  ["ideas", "Ideas para tus publicaciones"],
];

export function LeerSitio({
  estudio,
  onCambiar,
}: {
  estudio: Estudio;
  onCambiar(cambios: Partial<Estudio>): void;
}) {
  const plataforma = usePlataforma();
  const id = useId();
  const web = estudio.contacto.web ?? "";
  const valida = pareceWeb(web);
  const [esMio, setEsMio] = useState(false);
  const [leyendo, setLeyendo] = useState(false);
  const [error, setError] = useState("");
  const [propuestas, setPropuestas] = useState<PropuestasSitio | null>(null);
  const [aviso, setAviso] = useState("");

  async function leer() {
    setLeyendo(true);
    setError("");
    setAviso("");
    const r = await leerMiSitio(estudio.id);
    setLeyendo(false);
    if (r.ok) setPropuestas(r.propuestas);
    else setError(r.error);
  }

  return (
    <Tarjeta className="p-4 sm:p-5">
      <h3 className="font-titulo text-base font-bold">¿Tenés sitio web?</h3>
      <p className="mt-1 text-sm text-suave">
        {conNombre("Posty lee hasta 5 páginas de tu sitio y te propone datos para completar tu perfil. Vos elegís qué sumar.", plataforma)}
      </p>
      <label className="mt-3 block text-sm font-medium" htmlFor={`${id}-web`}>
        Dirección de tu sitio
      </label>
      <input
        id={`${id}-web`}
        type="url"
        inputMode="url"
        className="mt-1.5 w-full rounded-xl border border-linea bg-panel px-3.5 py-2.5 text-[15px] outline-none transition focus:border-coral-profundo/60 focus:ring-4 focus:ring-coral/15"
        value={web}
        placeholder="https://mimarca.com"
        onChange={(e) =>
          onCambiar({ contacto: { ...estudio.contacto, web: e.target.value } })
        }
      />
      <label className="mt-3 flex items-start gap-2.5 text-sm">
        <input
          type="checkbox"
          className="mt-0.5 size-5 shrink-0 accent-coral"
          checked={esMio}
          onChange={(e) => setEsMio(e.target.checked)}
        />
        <span>Es el sitio de mi marca</span>
      </label>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Boton
          variante="primario"
          disabled={!valida || !esMio || leyendo}
          onClick={leer}
          className="min-h-11 w-full sm:w-auto"
        >
          Leer mi sitio
        </Boton>
        {leyendo && (
          <p role="status" className="text-sm text-suave">
            Leyendo tu sitio… puede tardar unos segundos
          </p>
        )}
      </div>
      {web && !valida && (
        <p className="mt-2 text-xs text-suave">
          Escribí la dirección completa, por ejemplo mimarca.com.
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="mt-3 rounded-xl bg-realce px-4 py-3 text-sm text-tinta"
        >
          {error}
        </p>
      )}
      {aviso && (
        <p role="status" className="mt-3 text-sm font-medium">
          {aviso}
        </p>
      )}
      {propuestas && (
        <Ventana
          estudio={estudio}
          propuestas={propuestas}
          onCerrar={() => setPropuestas(null)}
          onSumar={(cambios, n) => {
            if (n > 0) onCambiar(cambios);
            setAviso(
              n > 0
                ? `Listo: sumamos ${n} ${n === 1 ? "cosa" : "cosas"} a tu perfil.`
                : "No sumamos nada nuevo.",
            );
            setPropuestas(null);
          }}
        />
      )}
    </Tarjeta>
  );
}

function Unico({
  nombre,
  titulo,
  p,
  usar,
  onUsar,
  actual,
}: {
  nombre: string;
  titulo: string;
  p: { texto: string; cita: string };
  usar: boolean;
  onUsar(v: boolean): void;
  actual: string;
}) {
  return (
    <fieldset className="mt-5">
      <legend className="font-titulo text-sm font-bold">{titulo}</legend>
      {[false, true].map((v) => (
        <label
          key={String(v)}
          className="mt-2 flex items-start gap-2.5 text-sm"
        >
          <input
            type="radio"
            name={nombre}
            className="mt-0.5 size-5 shrink-0 accent-coral"
            checked={usar === v}
            onChange={() => onUsar(v)}
          />
          <span className="min-w-0 break-words">
            <b>{v ? "Usar la del sitio" : "Dejar la mía"}</b>
            <br />
            {v ? p.texto : actual || "(vacía)"}
          </span>
        </label>
      ))}
      <p className="mt-1.5 text-xs text-suave">Lo sacamos de: “{p.cita}”</p>
    </fieldset>
  );
}

function Ventana({
  estudio,
  propuestas,
  onCerrar,
  onSumar,
}: {
  estudio: Estudio;
  propuestas: PropuestasSitio;
  onCerrar(): void;
  onSumar(cambios: Partial<Estudio>, n: number): void;
}) {
  const id = useId();
  const cerrar = useRef(onCerrar);
  useEffect(() => {
    cerrar.current = onCerrar;
  });
  const [marcadas, setMarcadas] = useState<Set<string>>(new Set());
  const [usarDesc, setUsarDesc] = useState(false);
  const [usarZona, setUsarZona] = useState(false);

  useEffect(() => {
    const anterior = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && cerrar.current();
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("keydown", tecla);
      document.body.style.overflow = overflow;
      anterior?.focus?.();
    };
  }, []);

  const actuales = (k: Lista): string[] =>
    k === "ideas" ? (estudio.sitio?.ideas ?? []) : (estudio[k] ?? []);
  // Solo se ofrece lo que todavía no está en el perfil.
  const grupos = GRUPOS.map(([k, titulo]) => {
    const ya = new Set(actuales(k).map(norm));
    return {
      k,
      titulo,
      items: propuestas[k].filter((p) => !ya.has(norm(p.texto))),
    };
  }).filter((g) => g.items.length);
  const desc =
    propuestas.descripcion &&
    norm(propuestas.descripcion.texto) !== norm(estudio.descripcion)
      ? propuestas.descripcion
      : undefined;
  const zona =
    propuestas.zona &&
    norm(propuestas.zona.texto) !== norm(estudio.publico.zona)
      ? propuestas.zona
      : undefined;
  const vacio = !desc && !zona && grupos.length === 0;
  const clave = (k: string, t: string) => `${k}|${t}`;
  const todas = grupos.flatMap((g) => g.items.map((p) => clave(g.k, p.texto)));

  function confirmar() {
    const cambios: Partial<Estudio> = {};
    let n = 0;
    if (desc && usarDesc) {
      cambios.descripcion = desc.texto;
      n++;
    }
    if (zona && usarZona) {
      cambios.publico = { ...estudio.publico, zona: zona.texto };
      n++;
    }
    let ideas = estudio.sitio?.ideas ?? [];
    for (const g of grupos) {
      const elegidos = g.items
        .filter((p) => marcadas.has(clave(g.k, p.texto)))
        .map((p) => p.texto);
      if (!elegidos.length) continue;
      const antes = actuales(g.k);
      const despues = sumar(antes, elegidos, g.k === "ideas" ? 12 : Infinity);
      n += despues.length - antes.length;
      if (g.k === "ideas") ideas = despues;
      else (cambios as Record<string, unknown>)[g.k] = despues;
    }
    if (ideas !== estudio.sitio?.ideas)
      cambios.sitio = { leido: new Date().toISOString().slice(0, 10), ideas };
    onSumar(cambios, n);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6"
      role="presentation"
    >
      <button
        type="button"
        aria-label="Ahora no"
        tabIndex={-1}
        onClick={onCerrar}
        className="absolute inset-0 animate-[aparecer_.2s_ease-out] bg-tinta/55 backdrop-blur-[2px]"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-t`}
        className="relative flex max-h-[92dvh] w-full max-w-lg animate-[subir_.22s_ease-out] flex-col rounded-t-3xl bg-panel p-5 shadow-2xl sm:rounded-3xl sm:p-6"
      >
        <h2
          id={`${id}-t`}
          className="flex items-center gap-2 font-titulo text-xl font-bold tracking-tight"
        >
          <Icono nombre="check" className="size-5 shrink-0" />
          Esto encontramos en tu sitio
        </h2>
        <div className="mt-2 min-h-0 flex-1 overflow-y-auto pr-1">
          {vacio ? (
            <p className="text-[15px] text-suave">
              No encontramos nada nuevo para sumar a tu perfil.
            </p>
          ) : (
            <>
              {desc && (
                <Unico
                  nombre={`${id}-d`}
                  titulo="Descripción"
                  p={desc}
                  usar={usarDesc}
                  onUsar={setUsarDesc}
                  actual={estudio.descripcion}
                />
              )}
              {zona && (
                <Unico
                  nombre={`${id}-z`}
                  titulo="Zona"
                  p={zona}
                  usar={usarZona}
                  onUsar={setUsarZona}
                  actual={estudio.publico.zona}
                />
              )}
              {grupos.map((g) => (
                <fieldset key={g.k} className="mt-5">
                  <legend className="font-titulo text-sm font-bold">
                    {g.titulo}
                  </legend>
                  {g.items.map((p) => {
                    const c = clave(g.k, p.texto);
                    return (
                      <label
                        key={c}
                        className="mt-2 flex items-start gap-2.5 text-sm"
                      >
                        <input
                          type="checkbox"
                          className="mt-0.5 size-5 shrink-0 accent-coral"
                          checked={marcadas.has(c)}
                          onChange={(e) =>
                            setMarcadas((m) =>
                              e.target.checked
                                ? new Set(m).add(c)
                                : new Set([...m].filter((x) => x !== c)),
                            )
                          }
                        />
                        <span className="min-w-0 break-words">
                          {p.texto}
                          <span className="mt-0.5 block text-xs text-suave">
                            Lo sacamos de: “{p.cita}”
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </fieldset>
              ))}
            </>
          )}
        </div>
        <div className="mt-5 flex flex-wrap gap-2 sm:justify-end">
          <Boton
            autoFocus
            onClick={onCerrar}
            className="min-h-11 w-full sm:w-auto"
          >
            Ahora no
          </Boton>
          {!vacio && grupos.length > 0 && (
            <Boton
              onClick={() => setMarcadas(new Set(todas))}
              className="min-h-11 w-full sm:w-auto"
            >
              Marcar todo
            </Boton>
          )}
          {!vacio && (
            <Boton
              variante="primario"
              onClick={confirmar}
              className="min-h-11 w-full sm:w-auto"
            >
              Sumar lo elegido
            </Boton>
          )}
        </div>
      </div>
    </div>
  );
}
