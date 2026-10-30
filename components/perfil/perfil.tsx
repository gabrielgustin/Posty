"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEstudio } from "@/components/proveedor-datos";
import { GaleriaFotos } from "@/components/perfil/fotos";
import { LeerSitio } from "@/components/perfil/leer-sitio";
import { Confirmacion } from "@/components/confirmacion";
import { Suscripcion } from "@/components/perfil/suscripcion";
import { cancelarCobro, cobroDisponible, estadoDeLaSuscripcion } from "@/lib/mp/cliente";
import { Escalado, LogoEstudio } from "@/components/piezas/base";
import { PlantillaPost, POST } from "@/components/piezas/post";
import { Boton, CAMPO, Encabezado, Icono, Tarjeta } from "@/components/ui";
import { Selector } from "@/components/selector";
import { eliminarAcceso } from "@/lib/accesos";
import { esDueno } from "@/lib/admin/es-dueno";
import { cambiarClaveConActual, emailDeLaSesion, validarClaveNueva } from "@/lib/clave";
import { WHATSAPP } from "@/components/landing/contenido";
import { usePlataforma } from "@/components/plataforma";
import { conNombre } from "@/lib/plataforma";
import { descargar } from "@/lib/descarga";
import { TIPOGRAFIAS } from "@/lib/marca";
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
  ["datos", "Mis datos"],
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

const CAMPO_CLAVE = `${CAMPO} !text-[16px]`;

const AVISOS_CLAVE = {
  "actual-incorrecta": "La contraseña actual no es correcta.",
  misma: "Elegí una distinta de la actual.",
  debil: "Esa contraseña es muy fácil de adivinar. Probá con otra más larga.",
  demasiados: "Probaste muchas veces. Esperá unos minutos y probá de nuevo.",
  error: "No pudimos cambiar tu contraseña. Probá de nuevo en un rato.",
} as const;

// Cambiar la contraseña (pide la actual). Con la demostración no hay contraseña; si mira un administrador
// la cuenta de un cliente, no se muestra.
function CambiarClave() {
  const { real } = useEstudio();
  const [email, setEmail] = useState<string | null>(null);
  const [dueno, setDueno] = useState(false);
  const [ver, setVer] = useState(false);
  const [enCurso, setEnCurso] = useState(false);
  const [aviso, setAviso] = useState<{ ok: boolean; texto: string } | null>(null);

  useEffect(() => {
    if (!real) return;
    let vigente = true;
    esDueno()
      .then((v) => vigente && setDueno(v))
      .catch(() => undefined);
    emailDeLaSesion().then((e) => vigente && setEmail(e));
    return () => {
      vigente = false;
    };
  }, [real]);

  if (!real) {
    return (
      <div>
        <p className="text-sm font-medium">Tu contraseña</p>
        <p className="mt-1 text-sm text-suave">En la demostración no hay contraseña para cambiar.</p>
      </div>
    );
  }
  if (dueno || !email) return null;

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formulario = e.currentTarget;
    const datos = new FormData(formulario);
    const actual = String(datos.get("actual") ?? "");
    const nueva = String(datos.get("nueva") ?? "");
    const v = validarClaveNueva(nueva, String(datos.get("repetida") ?? ""));
    if (!v.ok) {
      setAviso({
        ok: false,
        texto: v.motivo === "corta" ? "Tiene que tener al menos 8 caracteres." : "Las dos contraseñas no coinciden.",
      });
      return;
    }
    setAviso(null);
    setEnCurso(true);
    const r = await cambiarClaveConActual(actual, nueva);
    setEnCurso(false);
    if (r === "ok") {
      formulario.reset();
      setAviso({ ok: true, texto: "Listo: cambiaste tu contraseña y cerramos tus sesiones en otros dispositivos." });
    } else setAviso({ ok: false, texto: AVISOS_CLAVE[r] });
  }

  const tipo = ver ? "text" : "password";
  return (
    <form onSubmit={enviar} className="flex flex-col gap-3">
      <div>
        <p className="text-sm font-medium">Tu contraseña</p>
        <p className="mt-1 break-words text-sm text-suave">
          Entrás con: <strong className="font-semibold text-tinta">{email}</strong>
        </p>
      </div>
      <label className="block text-sm font-medium">
        Contraseña actual
        <input name="actual" type={tipo} autoComplete="current-password" required className={`${CAMPO_CLAVE} mt-1.5`} />
      </label>
      <label className="block text-sm font-medium">
        Contraseña nueva
        <input name="nueva" type={tipo} autoComplete="new-password" minLength={8} required className={`${CAMPO_CLAVE} mt-1.5`} />
      </label>
      <label className="block text-sm font-medium">
        Repetí la contraseña nueva
        <input name="repetida" type={tipo} autoComplete="new-password" minLength={8} required className={`${CAMPO_CLAVE} mt-1.5`} />
      </label>
      {aviso && (
        <p
          role={aviso.ok ? "status" : "alert"}
          className={`rounded-xl px-4 py-3 text-sm text-tinta ${aviso.ok ? "bg-emerald-500/15" : "bg-coral/15"}`}
        >
          {aviso.texto}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Boton type="submit" variante="primario" disabled={enCurso}>
          {enCurso ? "Cambiando…" : "Cambiar contraseña"}
        </Boton>
        <Boton onClick={() => setVer((v) => !v)} aria-pressed={ver}>
          {ver ? "Ocultar contraseñas" : "Mostrar contraseñas"}
        </Boton>
      </div>
    </form>
  );
}

// "2026-11-21" -> "21 de noviembre" (la fecha viene sin hora: se lee al mediodía UTC para que no cambie de día).
function fechaCorta(dia: string) {
  return new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${dia}T12:00:00Z`));
}

// Contraseña, descarga y eliminación de los datos de la cuenta.
function MisDatos({ estudio }: { estudio: Estudio }) {
  const { piezas, historial, eliminarEstudio } = useEstudio();
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [escrito, setEscrito] = useState("");
  const [borrando, setBorrando] = useState(false);
  const [errorBaja, setErrorBaja] = useState("");
  const coincide = escrito.trim().toLowerCase() === estudio.nombre.trim().toLowerCase();

  function exportar() {
    const datos = {
      exportadoEl: new Date().toISOString(),
      cuenta: estudio,
      publicaciones: piezas,
      historial,
    };
    descargar(new Blob([JSON.stringify(datos, null, 2)], { type: "application/json" }), `posty-${estudio.slug}-datos.json`);
  }

  async function eliminar() {
    setBorrando(true);
    setErrorBaja("");
    // Primero se cancela el cobro en Mercado Pago: si no se puede, no se borra nada (no se cobra a una cuenta borrada).
    const baja = await cancelarCobro(estudio.id);
    if (!baja.ok) {
      setErrorBaja(baja.error);
      setBorrando(false);
      return;
    }
    eliminarAcceso(estudio.slug);
    await eliminarEstudio(estudio.id);
    router.replace("/");
  }

  return (
    <div className="flex flex-col gap-6">
      <CambiarClave />

      <div className="border-t border-linea pt-6">
        <p className="text-sm font-medium">Descargá una copia de tus datos</p>
        <p className="mt-1 text-sm text-suave">
          Un archivo con tu perfil, tus publicaciones y tu historial, para que te lo lleves.
        </p>
        <Boton className="mt-3" onClick={exportar}>
          <Icono nombre="entrega" className="size-4" />
          Descargar mis datos
        </Boton>
      </div>

      <div className="border-t border-linea pt-6">
        <p className="text-sm font-medium">Eliminar mi cuenta</p>
        <p className="mt-1 text-sm text-suave">
          Se borran tu perfil, tus publicaciones y tu historial. No se puede deshacer.
        </p>
        {!abierto ? (
          <Boton variante="sutil" className="mt-3 text-red-700 dark:text-red-300" onClick={() => setAbierto(true)}>
            Quiero eliminar mi cuenta
          </Boton>
        ) : (
          <div className="mt-3 rounded-xl border border-red-600/30 bg-red-50 p-4 dark:bg-red-400/10">
            <p className="text-sm">
              Antes de eliminar, te recomendamos descargar tus datos. Para confirmar, escribí el nombre de tu marca:{" "}
              <strong className="font-semibold">{estudio.nombre}</strong>
            </p>
            <input
              value={escrito}
              onChange={(e) => setEscrito(e.target.value)}
              aria-label="Nombre de la marca para confirmar"
              className={`${CAMPO} mt-3`}
              autoComplete="off"
            />
            <div className="mt-3 flex flex-wrap gap-2">
              <Boton
                onClick={() => {
                  setAbierto(false);
                  setEscrito("");
                }}
                disabled={borrando}
              >
                Cancelar
              </Boton>
              <Boton
                disabled={!coincide || borrando}
                onClick={eliminar}
                className="bg-red-700 text-white hover:bg-red-800 disabled:hover:bg-red-700"
              >
                {borrando ? "Eliminando…" : "Eliminar definitivamente"}
              </Boton>
            </div>
            {errorBaja && (
              <p role="alert" className="mt-3 text-sm text-tinta">
                {errorBaja}
              </p>
            )}
          </div>
        )}
      </div>

      <p className="text-xs text-suave">
        Más información en los{" "}
        <Link href="/terminos" className="underline underline-offset-4 hover:text-tinta">
          términos y condiciones
        </Link>{" "}
        y en la{" "}
        <Link href="/privacidad" className="underline underline-offset-4 hover:text-tinta">
          política de privacidad
        </Link>
        .
      </p>
    </div>
  );
}

function Seccion({ id, titulo, ayuda, children }: { id?: string; titulo: string; ayuda?: string; children: React.ReactNode }) {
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

function SelectorTipografia({ valor, onCambio }: { valor: string; onCambio(clave: string): void }) {
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-4">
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

export function Perfil() {
  const { listo, estudio, guardarEstudio, real } = useEstudio();
  const plataforma = usePlataforma();
  const [confirmandoBaja, setConfirmandoBaja] = useState(false);
  const [procesandoBaja, setProcesandoBaja] = useState(false);
  const [errorBaja, setErrorBaja] = useState("");
  // Hasta cuándo sigue activa la cuenta tras la baja (AAAA-MM-DD) y si el cobro quedó cancelado en Mercado Pago.
  const [hastaBaja, setHastaBaja] = useState<string | null>(null);
  const [cobroCancelado, setCobroCancelado] = useState(false);
  const [versionCobro, setVersionCobro] = useState(0); // fuerza a «Cobro mensual» a volver a consultar

  const idBaja = estudio?.bajaSolicitada ? estudio.id : null;
  useEffect(() => {
    if (!idBaja || !cobroDisponible) return;
    let vivo = true;
    void estadoDeLaSuscripcion(idBaja).then((d) => {
      if (!vivo || !d) return;
      setHastaBaja((antes) => antes ?? d.vigenteHasta);
      setCobroCancelado(d.estado === "cancelada");
    });
    return () => {
      vivo = false;
    };
  }, [idBaja]);
  const archivo = useRef<HTMLInputElement>(null);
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
  const simboloOriginal = "asterisco";
  const avance = pendientes(estudio);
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
            <div>
              <span className="mb-1.5 block text-sm font-medium">Logo</span>
              <div className="flex flex-wrap items-center gap-4">
                <div
                  className="flex h-20 min-w-[min(12rem,100%)] items-center justify-center rounded-xl px-5"
                  style={{ background: estudio.colores.primario }}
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
                  {estudio.logo.tipo === "imagen" && estudio.logo.src && (
                    <Boton variante="sutil" onClick={() => cambiar({ logo: { tipo: "simbolo", simbolo: simboloOriginal } })}>
                      Eliminar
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
              <span className="mb-1.5 block text-sm font-medium">Tipografía de los títulos</span>
              <SelectorTipografia valor={estudio.tipografia} onCambio={(tipografia) => cambiar({ tipografia })} />
            </div>
            <div>
              <span className="mb-1.5 block text-sm font-medium">Tipografía de los textos</span>
              <SelectorTipografia valor={estudio.tipografiaTexto} onCambio={(tipografiaTexto) => cambiar({ tipografiaTexto })} />
            </div>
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

          {/* Marca blanca: las cuentas de un revendedor no pagan por Mercado Pago ni piden la baja acá. */}
          {!estudio.revendedor && (
          <>
          <Seccion id="suscripcion" titulo="Cobro mensual" ayuda="Pagás con Mercado Pago. Sin permanencia: podés darte de baja cuando quieras.">
            <Suscripcion key={versionCobro} estudio={estudio} />
          </Seccion>

          <Seccion
            id="baja"
            titulo="Baja de la suscripción"
            ayuda="Sin permanencia. Si pedís la baja, se cancela el cobro automático y tu cuenta sigue activa hasta el final del mes que ya pagaste."
          >
            {estudio.bajaSolicitada ? (
              <div className="flex flex-col gap-3">
                <p className="rounded-xl bg-realce px-4 py-3 text-sm">
                  Pediste la baja el <strong>{fechaCorta(estudio.bajaSolicitada)}</strong>.{" "}
                  {hastaBaja ? (
                    <>
                      Tu cuenta sigue activa hasta el <strong>{fechaCorta(hastaBaja)}</strong> y después no se renueva.
                    </>
                  ) : (
                    "Tu cuenta sigue activa hasta el final del período pagado y después no se renueva."
                  )}
                </p>
                <div>
                  <Boton
                    onClick={() => {
                      cambiar({ bajaSolicitada: undefined });
                      setVersionCobro((v) => v + 1);
                    }}
                  >
                    Me arrepentí, quiero seguir
                  </Boton>
                  {cobroCancelado && (
                    <p className="mt-2 text-sm text-suave">
                      El cobro automático ya se canceló: para seguir, volvé a suscribirte en «Cobro mensual»
                      {hastaBaja ? `. No pagás dos veces: el próximo cobro será el ${fechaCorta(hastaBaja)}` : ""}.
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <div>
                <Boton onClick={() => setConfirmandoBaja(true)}>Pedir la baja</Boton>
              </div>
            )}
          </Seccion>

          {confirmandoBaja && (
            <Confirmacion
              titulo="¿Querés pedir la baja?"
              confirmar="Sí, pedir la baja"
              cancelar="No, seguir con Posty"
              ocupado={procesandoBaja}
              error={errorBaja}
              onCerrar={() => {
                setConfirmandoBaja(false);
                setErrorBaja("");
              }}
              onConfirmar={async () => {
                setProcesandoBaja(true);
                setErrorBaja("");
                // Primero se cancela el cobro en Mercado Pago; si falla, la baja no se registra y se avisa.
                const r = await cancelarCobro(estudio.id);
                setProcesandoBaja(false);
                if (!r.ok) {
                  setErrorBaja(r.error);
                  return;
                }
                setHastaBaja(r.hasta);
                setCobroCancelado(r.cancelado);
                cambiar({ bajaSolicitada: new Date().toISOString().slice(0, 10) });
                setVersionCobro((v) => v + 1);
                setConfirmandoBaja(false);
              }}
            >
              <p>Se cancela el cobro automático. Tu cuenta sigue activa hasta el final del mes que ya pagaste y después no se renueva.</p>
              <p className="mt-2">Si te arrepentís, podés volver a suscribirte sin pagar dos veces.</p>
            </Confirmacion>
          )}
          </>
          )}

          <Seccion id="datos" titulo="Mis datos" ayuda="Tu información es tuya: te la podés llevar o borrar cuando quieras.">
            <MisDatos estudio={estudio} />
          </Seccion>

        </div>

        <aside className="sticky top-16 hidden lg:block">
          <VistaPrevia estudio={estudio} />
        </aside>
      </div>
    </>
  );
}
