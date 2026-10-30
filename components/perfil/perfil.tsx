"use client";

import { useState } from "react";
import { useEstudio } from "@/components/proveedor-datos";
import { GaleriaFotos } from "@/components/perfil/fotos";
import { LeerSitio } from "@/components/perfil/leer-sitio";
import { LogoDeLaMarca } from "@/components/perfil/logo";
import { TipografiasGoogle, TipografiasPropias } from "@/components/perfil/tipografias";
import { claveDeGoogle, familiaDeGoogle, googleDe } from "@/lib/fuentes-google";
import { claveDePropia, familiaDePropia, fuenteValida, type FuentePropia } from "@/lib/fuentes-propias";
import { Escalado } from "@/components/piezas/base";
import { PlantillaPost, POST } from "@/components/piezas/post";
import { Boton, CAMPO, Encabezado, Icono, Tarjeta } from "@/components/ui";
import { Selector } from "@/components/selector";
import { WHATSAPP } from "@/components/landing/contenido";
import { usePlataforma } from "@/components/plataforma";
import { conNombre } from "@/lib/plataforma";
import { extrasDe, MAX_COLORES_EXTRA, TIPOGRAFIAS } from "@/lib/marca";
import { pendientes } from "@/lib/perfil";
import { usuarioDeInstagram } from "@/lib/referencias";
import { pautasActivas, quitarPauta } from "@/lib/ia/pautas";
import {
  areasSugeridas,
  diferencialesSugeridos,
  llamadosSugeridos,
  palabrasNoSugeridas,
  palabrasSiSugeridas,
  prolijo,
  revisarEntrada,
} from "@/lib/sugerencias";
import { PLANES, RUBROS, type Emojis, type Estudio, type Plan, type Trato, type Voz } from "@/lib/tipos";

function pedidoDeCambio(estudio: Estudio, plan: string) {
  const mensaje = `Hola, quiero cambiar el plan de ${estudio.nombre} (${estudio.slug}) a ${plan}.`;
  return `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(mensaje)}`;
}

const SECCIONES = [
  ["negocio", "Tu negocio"],
  ["marca", "Marca"],
  ["fotos", "Tus fotos"],
  ["voz", "Voz y estilo"],
  ["publico", "Público"],
  ["contenido", "Contenido"],
  ["contacto", "Contacto"],
  ["plan", "Plan"],
] as const;

const COLORES = [
  { clave: "primario", nombre: "Principal", ayuda: "Fondo de las piezas más fuertes" },
  { clave: "secundario", nombre: "Secundario", ayuda: "Fondo alternativo" },
  { clave: "acento", nombre: "Acento", ayuda: "Detalles y números" },
  { clave: "fondo", nombre: "Fondo claro", ayuda: "Piezas de lectura" },
] as const;

const TRATOS: Record<Trato, { nombre: string; ejemplo: string }> = {
  vos: { nombre: "De vos", ejemplo: "“Consultá antes de firmar.”" },
  usted: { nombre: "De usted", ejemplo: "“Consulte antes de firmar.”" },
  tu: { nombre: "De tú", ejemplo: "“Consulta antes de firmar.”" },
};

const EMOJIS: Record<Emojis, string> = { nunca: "Nunca", pocos: "Alguno, cada tanto", frecuentes: "Seguido" };

const ESCALAS: { clave: "formalidad" | "calidez" | "tecnicismo" | "extension"; nombre: string; bajo: string; alto: string }[] = [
  { clave: "formalidad", nombre: "Formalidad", bajo: "Relajada", alto: "Formal" },
  { clave: "calidez", nombre: "Calidez", bajo: "Sobria", alto: "Cálida" },
  { clave: "tecnicismo", nombre: "Lenguaje", bajo: "Simple", alto: "Técnico" },
  { clave: "extension", nombre: "Extensión de los textos", bajo: "Breves", alto: "Detallados" },
];

const OBJETIVOS = [
  "Educar",
  "Generar consultas",
  "Vender",
  "Ganar seguidores",
  "Posicionar la marca",
  "Mostrar al equipo",
  "Fidelizar clientes",
  "Generar confianza",
  "Anunciar novedades",
  "Promocionar ofertas",
  "Construir comunidad",
  "Atraer talento",
];
const PILARES = ["Consejos prácticos", "Preguntas frecuentes", "Detrás de escena", "Novedades", "Productos o servicios", "El equipo"];

// Frase de muestra para que la persona escuche cómo queda la voz que está armando.
function muestra(voz: Voz) {
  const usted = voz.trato === "usted";
  const base =
    voz.formalidad >= 4
      ? usted
        ? "Compartimos los puntos principales para que pueda decidir con información."
        : "Compartimos los puntos principales para que puedas decidir con información."
      : voz.formalidad <= 2
        ? usted
          ? "¿Le pasó esto? Le contamos qué hacer, paso a paso."
          : "¿Te pasó esto? Te contamos qué hacer, paso a paso."
        : usted
          ? "Le contamos qué tener en cuenta antes de decidir."
          : "Te contamos qué tener en cuenta antes de decidir.";
  const calida = voz.calidez >= 4 ? (usted ? " Estamos para acompañarlo." : " Estamos para acompañarte.") : "";
  const detalle = voz.extension >= 4 ? (usted ? " En esta publicación lo explicamos con ejemplos." : " En esta publicación te lo explicamos con ejemplos.") : "";
  const tecnica = voz.tecnicismo >= 4 ? " Usamos los términos propios del rubro." : "";
  const texto = base + calida + detalle + tecnica;
  if (voz.emojis === "frecuentes") return `✨ ${texto} 👇`;
  if (voz.emojis === "pocos") return `${texto} 👇`;
  return texto;
}

export function Seccion({ id, titulo, ayuda, children }: { id?: string; titulo: string; ayuda?: string; children: React.ReactNode }) {
  return (
    <Tarjeta className="p-5 md:p-7">
      <h2 id={id} className="scroll-mt-36 text-base font-semibold md:scroll-mt-24">
        {titulo}
      </h2>
      {ayuda && <p className="mt-1 text-sm text-suave">{ayuda}</p>}
      <div className="mt-5 flex flex-col gap-6">{children}</div>
    </Tarjeta>
  );
}

function Campo({ etiqueta, ayuda, children }: { etiqueta: string; ayuda?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium">{etiqueta}</span>
      {children}
      {ayuda && <span className="mt-1.5 block text-xs text-suave">{ayuda}</span>}
    </label>
  );
}

function Lista({
  etiqueta,
  ayuda,
  valores,
  onCambio,
  placeholder,
  sugerencias = [],
  tono = "neutro",
  claro = false,
  recuadro = false,
}: {
  etiqueta?: string;
  ayuda?: string;
  valores: string[];
  onCambio(valores: string[]): void;
  placeholder: string;
  sugerencias?: string[];
  tono?: "neutro" | "prohibido";
  // Con `claro`, lo escrito se revisa y se deja prolijo para que el generador lo entienda.
  claro?: boolean;
  // Frases largas: recuadro de esquinas casi rectas en lugar de píldora.
  recuadro?: boolean;
}) {
  const [texto, setTexto] = useState("");
  const [aviso, setAviso] = useState<string | null>(null);
  const yaEsta = (valor: string) => valores.some((v) => v.toLowerCase() === valor.toLowerCase());

  function agregar(valor = texto) {
    const limpio = claro ? prolijo(valor) : valor.trim();
    if (!limpio) return;
    if (claro) {
      const motivo = revisarEntrada(limpio);
      if (motivo) return setAviso(motivo);
    }
    setAviso(null);
    if (!yaEsta(limpio)) onCambio([...valores, limpio]);
    setTexto("");
  }

  const libres = sugerencias.filter((s) => !yaEsta(s));

  return (
    <div>
      {etiqueta && <span className="mb-1.5 block text-sm font-medium">{etiqueta}</span>}
      {ayuda && <p className="-mt-0.5 mb-2.5 text-xs text-suave">{ayuda}</p>}
      {valores.length > 0 && (
        <ul className="mb-3 flex flex-wrap gap-2">
          {valores.map((valor) => (
            <li
              key={valor}
              className={`inline-flex items-center gap-1 ${recuadro ? "rounded-md px-3 py-2 text-sm font-medium leading-snug" : "rounded-full py-1 pl-3 pr-1 text-sm"} ${
                tono === "prohibido" ? "bg-red-100 text-red-900 dark:bg-red-400/15 dark:text-red-200" : (recuadro ? "border border-linea bg-realce text-tinta" : "bg-realce text-tinta")
              }`}
            >
              {valor}
              <button
                type="button"
                aria-label={`Quitar ${valor}`}
                onClick={() => onCambio(valores.filter((v) => v !== valor))}
                className="relative grid size-6 place-items-center rounded-full opacity-60 after:absolute after:-inset-2 after:content-[''] hover:bg-black/10 hover:opacity-100"
              >
                <Icono nombre="cerrar" className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-2">
        <input
          value={texto}
          onChange={(e) => {
            setTexto(e.target.value);
            setAviso(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              agregar();
            }
          }}
          placeholder={placeholder}
          className={CAMPO}
        />
        <Boton onClick={() => agregar()} disabled={!texto.trim()} aria-label="Agregar">
          <Icono nombre="mas" className="size-4" />
          <span className="hidden sm:inline">Agregar</span>
        </Boton>
      </div>
      {aviso && <p className="mt-2 text-sm text-red-700 dark:text-red-300">{aviso}</p>}
      {libres.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-2">
          {libres.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => agregar(s)}
              className="inline-flex items-center gap-1 rounded-full border border-dashed border-linea px-3 py-1 text-sm min-h-11 text-suave hover:border-tinta/40 hover:text-tinta"
            >
              <Icono nombre="mas" className="size-3.5" />
              {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Opciones<T extends string>({
  valor,
  opciones,
  onCambio,
}: {
  valor: T;
  opciones: Record<T, { nombre: string; ejemplo?: string } | string>;
  onCambio(valor: T): void;
}) {
  return (
    <div className="grid gap-2.5 sm:grid-cols-3">
      {(Object.keys(opciones) as T[]).map((clave) => {
        const opcion = opciones[clave];
        const nombre = typeof opcion === "string" ? opcion : opcion.nombre;
        const ejemplo = typeof opcion === "string" ? null : opcion.ejemplo;
        return (
          <button
            key={clave}
            type="button"
            aria-pressed={valor === clave}
            onClick={() => onCambio(clave)}
            className={`rounded-xl border p-3 text-left transition ${valor === clave ? "border-tinta bg-realce" : "border-linea hover:bg-realce"}`}
          >
            <span className="block text-sm font-semibold">{nombre}</span>
            {ejemplo && <span className="mt-0.5 block text-sm text-suave">{ejemplo}</span>}
          </button>
        );
      })}
    </div>
  );
}

function SelectorTipografia({ valor, onCambio, propias = [], google = [] }: { valor: string; onCambio(clave: string): void; propias?: FuentePropia[]; google?: string[] }) {
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-4">
      {google.map((n) => (
        <button
          key={n}
          type="button"
          aria-pressed={valor === claveDeGoogle(n)}
          onClick={() => onCambio(claveDeGoogle(n))}
          className={`rounded-xl border px-3 py-2.5 text-left transition ${valor === claveDeGoogle(n) ? "border-tinta bg-realce" : "border-linea hover:bg-realce"}`}
        >
          <span className="block truncate text-xl font-semibold leading-tight" style={{ fontFamily: familiaDeGoogle(n) }}>
            {n}
          </span>
          <span className="mt-0.5 block text-xs text-suave">Google Fonts</span>
        </button>
      ))}
      {propias.map((f) => (
        <button
          key={f.id}
          type="button"
          aria-pressed={valor === claveDePropia(f.id)}
          onClick={() => onCambio(claveDePropia(f.id))}
          className={`rounded-xl border px-3 py-2.5 text-left transition ${valor === claveDePropia(f.id) ? "border-tinta bg-realce" : "border-linea hover:bg-realce"}`}
        >
          <span className="block truncate text-xl font-semibold leading-tight" style={{ fontFamily: `"${familiaDePropia(f.id)}", system-ui, sans-serif` }}>
            {f.nombre}
          </span>
          <span className="mt-0.5 block text-xs text-suave">De tu empresa</span>
        </button>
      ))}
      {Object.entries(TIPOGRAFIAS).map(([clave, t]) => (
        <button
          key={clave}
          type="button"
          aria-pressed={valor === clave}
          onClick={() => onCambio(clave)}
          className={`rounded-xl border px-3 py-2.5 text-left transition ${valor === clave ? "border-tinta bg-realce" : "border-linea hover:bg-realce"}`}
        >
          <span className="block truncate text-xl font-semibold leading-tight" style={{ fontFamily: t.familia }}>
            {t.nombre}
          </span>
          <span className="mt-0.5 block text-xs text-suave">{t.estilo}</span>
        </button>
      ))}
    </div>
  );
}

// Achica el logo antes de guardarlo para que entre en el almacenamiento del navegador.
function VistaPrevia({ estudio }: { estudio: Estudio }) {
  const { piezas } = useEstudio();
  const pieza = piezas.find((p) => p.formato === "post" && p.estado !== "descartada") ?? piezas[0];
  if (!pieza) return null;
  // Los identificadores "c", "a" y "b" fuerzan cada uno de los tres fondos de la marca.
  return (
    <div>
      <p className="mb-3 text-sm font-medium">Así se ven tus piezas</p>
      <Escalado ancho={POST.ancho} alto={POST.alto} className="rounded-2xl border border-linea shadow-sm">
        <PlantillaPost estudio={estudio} pieza={{ ...pieza, id: "c" }} />
      </Escalado>
      <div className="mt-2.5 grid grid-cols-2 gap-2.5">
        {["a", "b"].map((id) => (
          <Escalado key={id} ancho={POST.ancho} alto={POST.alto} className="rounded-xl border border-linea">
            <PlantillaPost estudio={estudio} pieza={{ ...pieza, id }} />
          </Escalado>
        ))}
      </div>
      <p className="mt-3 text-xs text-suave">Las piezas alternan entre los tres fondos de tu marca.</p>
    </div>
  );
}

// Un color para arrancar al sumar uno nuevo: uno de los cuatro de la marca que todavía no esté entre los extras.
function siguienteExtra(estudio: Estudio) {
  const usados = new Set([...Object.values(estudio.colores), ...extrasDe(estudio)].map((c) => c.toUpperCase()));
  return ["#F59E0B", "#10B981", "#3B82F6", "#EC4899", "#8B5CF6", "#14B8A6"].find((c) => !usados.has(c)) ?? "#F59E0B";
}

export function Perfil() {
  const { listo, estudio, guardarEstudio, real } = useEstudio();
  const plataforma = usePlataforma();
  const [verMasLlamados, setVerMasLlamados] = useState(false);
  const [otroObjetivo, setOtroObjetivo] = useState("");

  // Un objetivo propio se suma a los de siempre y queda elegido.
  function sumarObjetivo() {
    if (!estudio) return;
    const nuevo = prolijo(otroObjetivo).slice(0, 60);
    setOtroObjetivo("");
    if (!nuevo || estudio.objetivos.some((o) => o.toLowerCase() === nuevo.toLowerCase())) return;
    cambiar({ objetivos: [...estudio.objetivos, nuevo] });
  }
  if (!listo || !estudio) return null;

  const cambiar = (cambios: Partial<Estudio>) => guardarEstudio({ ...estudio, ...cambios });
  const voz = (cambios: Partial<Voz>) => cambiar({ voz: { ...estudio.voz, ...cambios } });
  const contacto = (cambios: Partial<Estudio["contacto"]>) => cambiar({ contacto: { ...estudio.contacto, ...cambios } });
  const avance = pendientes(estudio);
  const propias = (estudio.fuentesPropias ?? []).filter(fuenteValida);
  const extras = extrasDe(estudio);
  const google = googleDe(estudio);
  const rubros = RUBROS.includes(estudio.rubro) ? RUBROS : [estudio.rubro, ...RUBROS];

  return (
    <>
      <Encabezado
        titulo="Perfil de la marca"
        descripcion="Todo lo que cargues acá es lo que usamos para planificar y escribir tu contenido. Los cambios se guardan solos."
      />

      <Tarjeta className="mb-4 p-5 md:p-6">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <p className="text-sm font-medium">
            {avance.porcentaje === 100 ? "Tu perfil está completo" : `Tu perfil está completo en un ${avance.porcentaje}%`}
          </p>
          <p className="text-xs text-suave">Cuanto más completo, más tuyo suena el contenido</p>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-realce">
          <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${avance.porcentaje}%` }} />
        </div>
        {avance.faltan.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {avance.faltan.slice(0, 4).map((f) => (
              <a
                key={f.texto}
                href={`#${f.seccion}`}
                className="inline-flex min-h-11 items-center gap-1 rounded-full border border-linea px-3 py-1 text-sm hover:bg-realce"
              >
                {f.texto}
                <Icono nombre="flecha" className="size-3.5 text-suave" />
              </a>
            ))}
          </div>
        )}
      </Tarjeta>

      <nav
        aria-label="Secciones del perfil"
        className="z-20 -mx-4 mb-4 flex flex-wrap gap-1.5 bg-fondo/95 px-4 py-2.5 backdrop-blur md:sticky md:top-0 md:-mx-10 md:px-10"
      >
        {SECCIONES.map(([id, nombre]) => (
          <a
            key={id}
            href={`#${id}`}
            className="inline-flex min-h-11 shrink-0 items-center rounded-full border border-linea bg-panel px-3.5 py-1.5 text-sm font-medium text-suave hover:text-tinta"
          >
            {nombre}
          </a>
        ))}
      </nav>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        <div className="flex min-w-0 flex-col gap-6">
          <Seccion id="negocio" titulo="Tu negocio" ayuda="Quién sos y qué hacés. Es la base de todo lo que escribimos.">
            <LeerSitio estudio={estudio} onCambiar={cambiar} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo etiqueta="Nombre de la marca">
                <input className={CAMPO} value={estudio.nombre} onChange={(e) => cambiar({ nombre: e.target.value })} />
              </Campo>
              <Campo etiqueta="Bajada" ayuda="La frase corta que acompaña al nombre.">
                <input className={CAMPO} value={estudio.bajada} onChange={(e) => cambiar({ bajada: e.target.value })} />
              </Campo>
              <Campo etiqueta="Rubro">
                <Selector
                  valor={estudio.rubro}
                  onCambio={(rubro) => cambiar({ rubro })}
                  ariaLabel="Rubro"
                  opciones={rubros.map((r) => ({ valor: r, etiqueta: r }))}
                />
              </Campo>
              <Campo
                etiqueta="Usuario de Instagram"
                ayuda="Escribí tu usuario o pegá el link de tu perfil. Tocá “Ver mi perfil” para comprobar que es el correcto."
              >
                <div className="relative">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-suave">@</span>
                  <input
                    className={`${CAMPO} pl-8`}
                    value={estudio.usuario}
                    placeholder="tumarca"
                    autoCapitalize="none"
                    autoCorrect="off"
                    onChange={(e) => {
                      // Si pegó el link del perfil o un @usuario, se queda con el usuario.
                      const entrada = e.target.value;
                      const desdeLink = /instagram\.com\//i.test(entrada) ? usuarioDeInstagram(entrada) : null;
                      cambiar({ usuario: (desdeLink ?? entrada).replace(/^@+/, "").replace(/[^\w.]/g, "") });
                    }}
                  />
                </div>
                {estudio.usuario && (
                  <a
                    href={`https://www.instagram.com/${estudio.usuario}/`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="toque mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-coral-profundo underline-offset-4 hover:underline"
                  >
                    Ver mi perfil en Instagram
                    <Icono nombre="flecha" className="size-3.5" />
                  </a>
                )}
              </Campo>
            </div>
            <Campo etiqueta="¿Qué hace tu negocio?" ayuda="Contalo como se lo contarías a alguien que no te conoce.">
              <textarea
                rows={3}
                className={CAMPO}
                value={estudio.descripcion}
                onChange={(e) => cambiar({ descripcion: e.target.value })}
                placeholder="Qué ofrecés, a quién y cómo trabajás."
              />
            </Campo>
            <Lista
              etiqueta="Áreas, productos o servicios"
              ayuda="Escribilos como los diría tu cliente (por ejemplo: “Derecho de familia”). Con eso armamos los temas."
              valores={estudio.areas}
              onCambio={(areas) => cambiar({ areas })}
              placeholder="Sumar uno"
              sugerencias={areasSugeridas(estudio.rubro)}
              claro
            />
            <Lista
              etiqueta="¿Qué te diferencia?"
              ayuda="Lo que querés que la gente recuerde de tu marca, en una frase corta."
              valores={estudio.diferenciales}
              onCambio={(diferenciales) => cambiar({ diferenciales })}
              placeholder="Por ejemplo: atención personalizada"
              sugerencias={diferencialesSugeridos(estudio.rubro)}
              claro
            />
            <p className="font-titulo text-base font-bold">Tu material: lo que hace único tu contenido</p>
            <Lista
              etiqueta="Preguntas que te hacen tus clientes"
              ayuda="Las que escuchás una y otra vez. Con eso armamos publicaciones que responden dudas reales."
              valores={estudio.preguntas ?? []}
              onCambio={(preguntas) => cambiar({ preguntas })}
              placeholder="Por ejemplo: ¿Cuánto tarda el trámite?"
              claro
              recuadro
            />
            <Lista
              etiqueta="Cómo trabajás, paso a paso"
              ayuda="Los pasos de tu proceso, en orden y con tus palabras."
              valores={estudio.proceso ?? []}
              onCambio={(proceso) => cambiar({ proceso })}
              placeholder="Por ejemplo: Primero hacemos una reunión sin costo"
              claro
              recuadro
            />
            <Lista
              etiqueta="Errores comunes que ves en tu rubro"
              ayuda="Lo que la gente hace mal y vos corregís."
              valores={estudio.errores ?? []}
              onCambio={(errores) => cambiar({ errores })}
              placeholder="Por ejemplo: Dejar la documentación para último momento"
              claro
              recuadro
            />
            <Lista
              etiqueta="Datos y números propios"
              ayuda="Solo datos reales de tu negocio (años, zona, tiempos). Nunca inventamos ninguno."
              valores={estudio.datos ?? []}
              onCambio={(datos) => cambiar({ datos })}
              placeholder="Por ejemplo: Atendemos en toda la zona norte"
              claro
              recuadro
            />
            <LogoDeLaMarca estudio={estudio} onCambiar={cambiar} />
          </Seccion>

          <div className="lg:hidden">
            <VistaPrevia estudio={estudio} />
          </div>

          <Seccion id="marca" titulo="Marca" ayuda="Los colores y las tipografías que llevan todas tus piezas.">
            <div>
              <span className="mb-1.5 block text-sm font-medium">Colores</span>
              <div className="grid grid-cols-[minmax(0,1fr)] gap-2.5 sm:grid-cols-2">
                {COLORES.map(({ clave, nombre, ayuda }) => (
                  <label
                    key={clave}
                    className="flex cursor-pointer items-center gap-3 rounded-xl border border-linea p-2.5 transition hover:bg-realce"
                  >
                    <span
                      className="relative size-11 shrink-0 overflow-hidden rounded-lg border border-black/10"
                      style={{ background: estudio.colores[clave] }}
                    >
                      <input
                        type="color"
                        value={estudio.colores[clave]}
                        onChange={(e) => cambiar({ colores: { ...estudio.colores, [clave]: e.target.value } })}
                        className="absolute inset-0 size-full cursor-pointer opacity-0"
                      />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium">
                        {nombre} <span className="font-normal uppercase text-suave">{estudio.colores[clave]}</span>
                      </span>
                      <span className="block text-xs text-suave">{ayuda}</span>
                    </span>
                  </label>
                ))}
              </div>
            </div>
            <div>
              <span className="mb-1 block text-sm font-medium">Colores extra (opcional)</span>
              <p className="mb-2 text-xs text-suave">
                {conNombre("Posty los usa de fondo y de detalle en algunas piezas nuevas, siempre con texto que se lea.", plataforma)} Hasta {MAX_COLORES_EXTRA}.
              </p>
              <div className="grid grid-cols-[minmax(0,1fr)] gap-2.5 sm:grid-cols-2">
                {extras.map((hex, i) => (
                  <div key={hex} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl border border-linea p-2.5">
                    <label className="relative size-11 shrink-0 cursor-pointer overflow-hidden rounded-lg border border-black/10" style={{ background: hex }}>
                      <input
                        type="color"
                        value={hex}
                        aria-label={`Color extra ${i + 1}`}
                        onChange={(e) => cambiar({ coloresExtra: extras.map((x, k) => (k === i ? e.target.value.toUpperCase() : x)) })}
                        className="absolute inset-0 size-full cursor-pointer opacity-0"
                      />
                    </label>
                    <span className="min-w-[6rem] flex-1 text-sm font-medium">
                      <span className="block">Tu color {i + 1}</span>
                      <span className="block text-xs font-normal uppercase text-suave">{hex}</span>
                    </span>
                    <Boton variante="sutil" className="ml-auto" aria-label={`Quitar color ${i + 1}`} onClick={() => cambiar({ coloresExtra: extras.filter((_, k) => k !== i) })}>
                      Quitar
                    </Boton>
                  </div>
                ))}
              </div>
              {extras.length < MAX_COLORES_EXTRA && (
                <div className="mt-2.5">
                  <Boton onClick={() => cambiar({ coloresExtra: [...extras, siguienteExtra(estudio)] })}>+ Sumar un color</Boton>
                </div>
              )}
            </div>
            <div>
              <span className="mb-1.5 block text-sm font-medium">Tipografía de los títulos</span>
              <SelectorTipografia valor={estudio.tipografia} onCambio={(tipografia) => cambiar({ tipografia })} propias={propias} google={google} />
            </div>
            <div>
              <span className="mb-1.5 block text-sm font-medium">Tipografía de los textos</span>
              <SelectorTipografia valor={estudio.tipografiaTexto} onCambio={(tipografiaTexto) => cambiar({ tipografiaTexto })} propias={propias} google={google} />
            </div>
            <TipografiasGoogle estudio={estudio} onCambiar={cambiar} />
            <TipografiasPropias estudio={estudio} onCambiar={cambiar} />
          </Seccion>

          <Seccion
            id="voz"
            titulo="Voz y estilo"
            ayuda="Cómo habla tu marca. Es lo que más pesa para que los textos suenen a vos y no a una plantilla."
          >
            <div>
              <span className="mb-1.5 block text-sm font-medium">¿Cómo le hablás a tu público?</span>
              <Opciones valor={estudio.voz.trato} opciones={TRATOS} onCambio={(trato) => voz({ trato })} />
            </div>

            <div className="grid gap-x-8 gap-y-5 sm:grid-cols-2">
              {ESCALAS.map((escala) => (
                <label key={escala.clave} className="block">
                  <span className="mb-2 block text-sm font-medium">{escala.nombre}</span>
                  <input
                    type="range"
                    min={1}
                    max={5}
                    step={1}
                    value={estudio.voz[escala.clave]}
                    onChange={(e) => voz({ [escala.clave]: Number(e.target.value) })}
                    className="h-10 w-full accent-[var(--tinta)]"
                  />
                  <span className="mt-1 flex justify-between text-xs text-suave">
                    <span>{escala.bajo}</span>
                    <span>{escala.alto}</span>
                  </span>
                </label>
              ))}
            </div>

            <div>
              <span className="mb-1.5 block text-sm font-medium">¿Usás emojis?</span>
              <Opciones valor={estudio.voz.emojis} opciones={EMOJIS} onCambio={(emojis) => voz({ emojis })} />
            </div>

            <div className="rounded-xl bg-realce px-4 py-3.5">
              <p className="text-xs text-suave">Así sonaría</p>
              <p className="mt-1 text-[15px] leading-relaxed">{muestra(estudio.voz)}</p>
            </div>

            <Lista
              etiqueta="Palabras y expresiones que sí usás"
              ayuda="Las que te identifican y querés ver en tus textos. Tocá una sugerencia para sumarla."
              valores={estudio.voz.palabrasSi}
              onCambio={(palabrasSi) => voz({ palabrasSi })}
              placeholder="Sumar una palabra o expresión"
              sugerencias={palabrasSiSugeridas(estudio)}
            />
            <Lista
              etiqueta="Palabras que no querés ver nunca"
              ayuda="Te sugerimos las que suelen caer mal en tu rubro y en el tono que elegiste."
              valores={estudio.voz.palabrasNo}
              onCambio={(palabrasNo) => voz({ palabrasNo })}
              placeholder="Sumar una palabra a evitar"
              tono="prohibido"
              sugerencias={palabrasNoSugeridas(estudio)}
            />
            <Lista
              recuadro
              etiqueta="Frases de la marca"
              ayuda="Lema, promesa o frases que repetís seguido."
              valores={estudio.voz.frases}
              onCambio={(frases) => voz({ frases })}
              placeholder="Sumar una frase"
            />
            <div>
              <Campo etiqueta="Llamado a la acción" ayuda="Cómo cerrás tus publicaciones: qué querés que haga quien te lee.">
                <input
                  className={CAMPO}
                  value={estudio.voz.llamado}
                  onChange={(e) => voz({ llamado: e.target.value })}
                  placeholder="Por ejemplo: Escribinos por WhatsApp"
                />
              </Campo>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {llamadosSugeridos(estudio.voz.trato)
                  .filter((l) => l !== estudio.voz.llamado)
                  .slice(0, verMasLlamados ? undefined : 6)
                  .map((l) => (
                  <button
                    key={l}
                    type="button"
                    onClick={() => voz({ llamado: l })}
                    className="rounded-full border border-dashed border-linea px-3 py-1 text-sm min-h-11 text-suave hover:border-tinta/40 hover:text-tinta"
                  >
                    {l}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setVerMasLlamados((v) => !v)}
                  className="min-h-11 rounded-full px-3 py-1 text-sm font-semibold text-coral-profundo hover:underline"
                >
                  {verMasLlamados ? "Ver menos" : "Ver más ideas"}
                </button>
              </div>
            </div>
            <Campo etiqueta="Otras indicaciones" ayuda="Cualquier cosa que le dirías a quien escribe por vos.">
              <textarea
                rows={3}
                className={CAMPO}
                value={estudio.voz.notas}
                onChange={(e) => voz({ notas: e.target.value })}
                placeholder="Por ejemplo: frases cortas, nada de mayúsculas sostenidas."
              />
            </Campo>
          </Seccion>

          <Seccion
            id="fotos"
            titulo="Tus fotos"
            ayuda="Fotos reales de tu equipo, tu local o tus productos para humanizar el contenido."
          >
            <GaleriaFotos estudio={estudio} onCambio={(fotos) => cambiar({ fotos })} />
          </Seccion>

          <Seccion id="publico" titulo="Público y objetivos" ayuda="A quién le hablás y para qué publicás.">
            <Campo etiqueta="¿Quién es tu cliente ideal?">
              <textarea
                rows={3}
                className={CAMPO}
                value={estudio.publico.descripcion}
                onChange={(e) => cambiar({ publico: { ...estudio.publico, descripcion: e.target.value } })}
                placeholder="Edad, situación, qué necesita, qué le preocupa."
              />
            </Campo>
            <div>
              <span className="mb-2 block text-sm font-medium">¿Qué buscás con tus redes?</span>
              <div className="flex flex-wrap gap-2">
                {[...new Set([...OBJETIVOS, ...estudio.objetivos])].map((o) => {
                  const activo = estudio.objetivos.includes(o);
                  return (
                    <button
                      key={o}
                      type="button"
                      aria-pressed={activo}
                      onClick={() =>
                        cambiar({ objetivos: activo ? estudio.objetivos.filter((x) => x !== o) : [...estudio.objetivos, o] })
                      }
                      className={`inline-flex min-h-11 md:min-h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium transition ${
                        activo ? "border-tinta bg-tinta text-fondo" : "border-linea bg-panel text-suave hover:text-tinta"
                      }`}
                    >
                      {activo && <Icono nombre="check" className="size-3.5" />}
                      {o}
                    </button>
                  );
                })}
              </div>
              <div className="mt-3 flex gap-2">
                <input
                  value={otroObjetivo}
                  onChange={(e) => setOtroObjetivo(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key !== "Enter") return;
                    e.preventDefault();
                    sumarObjetivo();
                  }}
                  placeholder="Sumar otro objetivo"
                  aria-label="Sumar otro objetivo"
                  maxLength={60}
                  className={CAMPO}
                />
                <Boton onClick={sumarObjetivo} disabled={!otroObjetivo.trim()}>
                  <Icono nombre="mas" className="size-4" />
                  <span className="hidden sm:inline">Agregar</span>
                </Boton>
              </div>
            </div>
          </Seccion>

          {pautasActivas(estudio.pautas).length > 0 && (
            <Seccion
              id="aprendido"
              titulo={conNombre("Lo que Posty aprendió de tus cambios", plataforma)}
              ayuda={conNombre("Cosas que pediste más de una vez. Posty las tiene en cuenta en todos tus textos.", plataforma)}
            >
              <ul className="space-y-2">
                {pautasActivas(estudio.pautas).map((pauta) => (
                  <li key={pauta.texto} className="flex items-center justify-between gap-3 rounded-xl border border-linea bg-panel px-3 py-2 text-sm">
                    <span>
                      {pauta.texto}
                      <span className="ml-2 text-xs text-suave">pedido {pauta.veces} veces</span>
                    </span>
                    <button
                      type="button"
                      className="shrink-0 text-xs font-medium text-suave underline"
                      onClick={() => cambiar({ pautas: quitarPauta(estudio.pautas, pauta.texto) })}
                    >
                      Quitar
                    </button>
                  </li>
                ))}
              </ul>
            </Seccion>
          )}

          <Seccion id="contenido" titulo="Contenido" ayuda="De qué hablás, de qué no, y qué va siempre al pie.">
            <Lista
              etiqueta="Pilares de contenido"
              ayuda="Los grandes tipos de publicación entre los que se reparte tu mes."
              valores={estudio.pilares}
              onCambio={(pilares) => cambiar({ pilares })}
              placeholder="Sumar un pilar"
              sugerencias={PILARES}
            />
            <Lista
              etiqueta="Temas sobre los que querés publicar"
              ayuda="De acá salen las ideas del mes. Se usan de a uno, sin repetir hasta agotarlos."
              valores={estudio.temasPermitidos}
              onCambio={(temasPermitidos) => cambiar({ temasPermitidos })}
              placeholder="Sumar un tema"
            />
            <Lista
              etiqueta="Temas prohibidos"
              ayuda="Nunca se genera contenido sobre estos temas."
              valores={estudio.temasProhibidos}
              onCambio={(temasProhibidos) => cambiar({ temasProhibidos })}
              placeholder="Sumar un tema que no se toca"
              tono="prohibido"
            />
            <Lista
              etiqueta="Hashtags que van siempre"
              valores={estudio.hashtagsFijos}
              onCambio={(hashtagsFijos) => cambiar({ hashtagsFijos: hashtagsFijos.map((h) => "#" + h.replace(/[#\s]/g, "")) })}
              placeholder="#TuMarca"
            />
            <Campo
              etiqueta="Aclaración al pie"
              ayuda="Texto que cierra cada publicación (por ejemplo, un aviso legal). Dejalo vacío si no hace falta."
            >
              <textarea
                rows={2}
                className={CAMPO}
                value={estudio.aclaracion}
                onChange={(e) => cambiar({ aclaracion: e.target.value })}
              />
            </Campo>
          </Seccion>

          <Seccion id="contacto" titulo="Contacto" ayuda="Para que las publicaciones puedan invitar a escribirte o visitarte.">
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo etiqueta="WhatsApp">
                <input
                  className={CAMPO}
                  inputMode="tel"
                  value={estudio.contacto.whatsapp}
                  onChange={(e) => contacto({ whatsapp: e.target.value })}
                  placeholder="+54 9 …"
                />
              </Campo>
              <Campo etiqueta="Mail">
                <input className={CAMPO} type="email" value={estudio.contacto.email} onChange={(e) => contacto({ email: e.target.value })} />
              </Campo>
              <Campo etiqueta="Sitio web">
                <input className={CAMPO} value={estudio.contacto.web} onChange={(e) => contacto({ web: e.target.value })} />
              </Campo>
              <Campo etiqueta="Horario de atención">
                <input className={CAMPO} value={estudio.contacto.horario} onChange={(e) => contacto({ horario: e.target.value })} />
              </Campo>
            </div>
            <Campo etiqueta="Dirección">
              <input className={CAMPO} value={estudio.contacto.direccion} onChange={(e) => contacto({ direccion: e.target.value })} />
            </Campo>
          </Seccion>

          <Seccion
            id="plan"
            titulo="Tu plan"
            ayuda={
              real && !estudio.revendedor
                ? "Define cuánto contenido te planificamos cada mes. Para cambiarlo, tocá el plan y nos escribís por WhatsApp."
                : "Define cuánto contenido te planificamos cada mes."
            }
          >
            <div className="grid gap-3 sm:grid-cols-2">
              {(Object.keys(PLANES) as Plan[]).map((clave) => {
                const plan = PLANES[clave];
                const activo = estudio.plan === clave;
                return (
                  <button
                    key={clave}
                    type="button"
                    aria-pressed={activo}
                    onClick={() => {
                      // Marca blanca: el plan lo cambia la administración, sin WhatsApp de Posty.
                      if (activo || (real && estudio.revendedor)) return;
                      // En una cuenta real el plan lo cambia Posty (va de la mano del cobro): se pide por WhatsApp.
                      if (real) window.open(pedidoDeCambio(estudio, plan.nombre), "_blank", "noopener");
                      else cambiar({ plan: clave });
                    }}
                    className={`rounded-2xl border p-4 text-left transition ${activo ? "border-tinta bg-realce" : "border-linea hover:bg-realce"}`}
                  >
                    <span className="flex items-center justify-between">
                      <span className="text-base font-semibold">{plan.nombre}</span>
                      {activo && <span className="rounded-full bg-tinta px-2.5 py-0.5 text-xs font-medium text-fondo">Tu plan</span>}
                    </span>
                    <span className="mt-3 flex flex-col gap-1.5 text-sm">
                      <span>{plan.publicaciones} publicaciones por semana</span>
                      <span>{plan.historias} historias por semana</span>
                      <span className={plan.reels ? "" : "text-suave line-through"}>1 reel por mes</span>
                      <span>Planificación del mes y calendario</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </Seccion>

        </div>

        <aside className="sticky top-16 hidden lg:block">
          <VistaPrevia estudio={estudio} />
        </aside>
      </div>
    </>
  );
}
