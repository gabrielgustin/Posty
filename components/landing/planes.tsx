import { LogoEstudio } from "@/components/piezas/base";
import { Icono } from "@/components/ui";
import { PLANES, type Plan } from "@/lib/tipos";
import { BotonInicio, Falta, Seccion } from "./base";
import { Revelar } from "./efectos";
import { ALBA, LUMBRE, NOGAL, PRECIOS, TILO } from "./contenido";
import { ContadorCm } from "./contador-cm";

type Dia = "publicacion" | "historia" | null;

const DIAS = ["L", "M", "M", "J", "V", "S", "D"];
// Lo que suma el plan Imparable respecto de Constante. Se muestra solo en su tarjeta.
const VENTAJAS_IMPARABLE: { titulo: string; detalle: string }[] = [
  {
    titulo: "Tus propias fotos en las piezas",
    detalle: "Subís fotos de tu equipo, tu local o tus productos y las usamos de portada, para que el contenido se vea más humano.",
  },
  {
    titulo: "Un reel por mes",
    detalle: "Un video corto, animado y con texto en pantalla, listo para subir.",
  },
  {
    titulo: "Más publicaciones e historias",
    detalle: "Una publicación y una historia más por semana que en Constante.",
  },
  {
    titulo: "Más margen para pedir cambios",
    detalle: "El doble de pedidos al mes para rehacer piezas o sumar las que necesites.",
  },
];

const COMUNES = ["Calendario del mes armado", "Tu marca en cada pieza", "Revisión y aprobación antes de publicar"];

// Cada línea del cupo lleva como viñeta el mismo símbolo que se ve en "Una semana tipo".
type Viñeta = Dia | "reel" | "check";
const plural = (cantidad: number, uno: string, varios: string) => `${cantidad} ${cantidad === 1 ? uno : varios}`;

// Reparto de ejemplo del cupo semanal, alternando historias y publicaciones.
function semanaTipo(plan: Plan): Dia[] {
  let { publicaciones, historias } = PLANES[plan];
  const dias: Dia[] = [];
  for (let i = 0; i < DIAS.length; i++) {
    const tocaHistoria =
      historias > 0 && (publicaciones === 0 || historias > publicaciones || dias[i - 1] !== "historia");
    if (tocaHistoria) historias--;
    else if (publicaciones > 0) publicaciones--;
    else {
      dias.push(null);
      continue;
    }
    dias.push(tocaHistoria ? "historia" : "publicacion");
  }
  return dias;
}

function Marca({ dia }: { dia: Dia }) {
  if (dia === "publicacion") return <span className="size-4 rounded-[5px] bg-tinta" />;
  if (dia === "historia") return <span className="size-4 rounded-full border-2 border-tinta" />;
  return <span className="size-1.5 rounded-full bg-linea" />;
}

function Tarjeta({ plan, destacado = false, retraso = 0 }: { plan: Plan; destacado?: boolean; retraso?: number }) {
  const { nombre, publicaciones, historias, reels } = PLANES[plan];
  const incluye: { texto: string; vineta: Viñeta }[] = [
    { texto: `${plural(publicaciones, "publicación", "publicaciones")} por semana`, vineta: "publicacion" },
    { texto: `${plural(historias, "historia", "historias")} por semana`, vineta: "historia" },
    ...(reels ? [{ texto: `${plural(reels, "reel", "reels")} por mes`, vineta: "reel" as const }] : []),
  ];

  return (
    <Revelar
      como="article"
      retraso={retraso}
      className={`flex flex-col rounded-3xl border bg-panel p-7 md:p-9 ${
        destacado ? "border-tinta shadow-xl shadow-black/5" : "border-linea"
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-xl tracking-tight">{nombre}</h3>
        {destacado && (
          <span className="rounded-full bg-[var(--sol)] px-3 py-1 text-xs font-semibold text-tinta">El más completo</span>
        )}
      </div>

      <div className="mt-5 flex min-h-12 items-baseline gap-2">
        {PRECIOS[plan] ? (
          <>
            <span className="titulo text-4xl tracking-tight">{PRECIOS[plan]}</span>
            <span className="text-sm text-suave">por mes</span>
          </>
        ) : (
          <Falta>precio del plan {nombre}</Falta>
        )}
      </div>
      <p className="mt-3 inline-flex self-start rounded-full bg-[var(--sol)] px-3 py-1 text-xs font-semibold text-tinta">
        Primer mes gratis
      </p>
      <p className="mt-3 text-[15px] text-suave">
        Hasta {publicaciones * 4} publicaciones y {historias * 4} historias al mes
        {reels ? `, más ${plural(reels, "reel", "reels")}` : ""}.
      </p>

      <div className="mt-7 rounded-2xl bg-realce/70 p-4">
        <p className="text-xs font-medium text-suave">Una semana tipo</p>
        <div className="mt-3 grid grid-cols-7">
          {semanaTipo(plan).map((dia, i) => (
            <div key={i} className="flex flex-col items-center gap-2.5">
              <span className="text-[11px] font-medium text-suave">{DIAS[i]}</span>
              <span className="dia grid h-4 place-items-center" style={{ "--i": i } as React.CSSProperties}>
                <Marca dia={dia} />
              </span>
            </div>
          ))}
        </div>
      </div>

      <ul className="mt-7 flex flex-col gap-3 text-[15px]">
        {incluye.map(({ texto, vineta }) => (
          <li key={texto} className="flex items-start gap-3">
            <span className="mt-0.5 grid size-4 shrink-0 place-items-center">
              {vineta === "check" ? (
                <Icono nombre="check" className="size-4" />
              ) : vineta === "reel" ? (
                <Icono nombre="reel" className="size-4" />
              ) : (
                <Marca dia={vineta} />
              )}
            </span>
            <span className={vineta === "check" ? "" : "font-semibold"}>{texto}</span>
          </li>
        ))}
      </ul>

      <div className="mb-9 mt-6 rounded-2xl bg-[var(--sol)]/30 p-4">
        <p className="text-sm font-semibold">{plan === "avanzado" ? `Todo lo de ${PLANES.inicial.nombre}:` : "Qué incluye:"}</p>
        <ul className="mt-3 flex flex-col gap-2.5">
          {COMUNES.map((texto) => (
            <li key={texto} className="flex items-start gap-3 text-[15px]">
              <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-tinta text-fondo">
                <Icono nombre="check" className="size-3.5" />
              </span>
              {texto}
            </li>
          ))}
        </ul>

        {plan === "avanzado" && (
          <>
            <p className="mt-5 border-t border-tinta/15 pt-4 text-sm font-semibold">Y además:</p>
            <ul className="mt-3 flex flex-col gap-3">
              {VENTAJAS_IMPARABLE.map(({ titulo, detalle }) => (
                <li key={titulo} className="flex items-start gap-3 text-[15px]">
                  <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-tinta text-fondo">
                    <Icono nombre="mas" className="size-3.5" />
                  </span>
                  <span>
                    <span className="block font-semibold">{titulo}</span>
                    <span className="mt-0.5 block text-sm leading-relaxed text-suave">{detalle}</span>
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      <BotonInicio plan={plan} variante={destacado ? "primario" : "secundario"} className="mt-auto w-full">
        Elegir {nombre}
      </BotonInicio>
    </Revelar>
  );
}

const INCLUYE_CM = [
  "Una cuenta por cada marca que llevás",
  "Cada marca con su logo, sus colores, su voz y su plan",
  "Todas desde el mismo panel",
  "Revisión y aprobación antes de publicar",
];

// Plan para quien lleva las redes de varias marcas. No es un Plan del panel: cada marca que
// administre tendrá el suyo (Constante o Imparable).
function TarjetaCm() {
  return (
    <Revelar
      como="article"
      retraso={240}
      className="flex flex-col rounded-3xl border border-linea bg-panel p-7 md:col-span-2 md:p-9 lg:col-span-1"
    >
      <h3 className="text-xl tracking-tight">Community Manager</h3>

      <ContadorCm>

        <div className="mt-7 rounded-2xl bg-realce/70 p-4">
          <p className="text-xs font-medium text-suave">Una cuenta por marca</p>
          <div className="mt-3 flex items-center">
            <div className="flex -space-x-2" aria-hidden>
              {[LUMBRE, ALBA, NOGAL, TILO].map(({ marca }) => (
                <span
                  key={marca.id}
                  className="grid size-10 place-items-center overflow-hidden rounded-full ring-2 ring-panel"
                  style={{ background: marca.colores.primario }}
                >
                  <LogoEstudio estudio={marca} alto={22} color="#fff" soloSimbolo />
                </span>
              ))}
            </div>
            <span className="ml-3 text-sm text-suave">y las que sumes</span>
          </div>
        </div>
  
        <ul className="mb-9 mt-7 flex flex-col gap-3 text-[15px]">
          {INCLUYE_CM.map((texto) => (
            <li key={texto} className="flex items-start gap-3">
              <span className="mt-0.5 grid size-4 shrink-0 place-items-center">
                <Icono nombre="check" className="size-4" />
              </span>
              <span>{texto}</span>
            </li>
          ))}
        </ul>
      </ContadorCm>
    </Revelar>
  );
}

export function Planes() {
  return (
    <Seccion
      id="planes"
      escalonado
      titulo="Tres planes, según lo que necesites"
      bajada="Suscripción mensual con el primer mes gratis. Los dos primeros son para una marca; el tercero, para quien lleva las redes de varias."
    >
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        <Tarjeta plan="inicial" />
        <Tarjeta plan="avanzado" destacado retraso={120} />
        <TarjetaCm />
      </div>
      <p className="mt-8 text-center text-sm text-suave">
        Sin permanencia · Baja inmediata desde tu perfil · Pagás con Mercado Pago
      </p>
    </Seccion>
  );
}
