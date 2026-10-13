import { Icono } from "@/components/ui";
import { PLANES, type Plan } from "@/lib/tipos";
import { BotonInicio, Falta, Seccion } from "./base";
import { PRECIOS } from "./contenido";

type Dia = "publicacion" | "historia" | null;

const DIAS = ["L", "M", "M", "J", "V", "S", "D"];
const COMUNES = ["Calendario del mes armado", "Tu marca en cada pieza", "Revisión y aprobación antes de publicar"];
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

function Tarjeta({ plan, destacado = false }: { plan: Plan; destacado?: boolean }) {
  const { nombre, publicaciones, historias, reels } = PLANES[plan];
  const incluye = [
    `${plural(publicaciones, "publicación", "publicaciones")} por semana`,
    `${plural(historias, "historia", "historias")} por semana`,
    ...(reels ? [`${plural(reels, "reel", "reels")} por mes`] : []),
    ...COMUNES,
  ];

  return (
    <article
      className={`flex flex-col rounded-3xl border bg-panel p-7 md:p-9 ${
        destacado ? "border-tinta shadow-xl shadow-black/5" : "border-linea"
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-xl font-semibold tracking-tight">{nombre}</h3>
        {destacado && (
          <span className="rounded-full bg-tinta px-3 py-1 text-xs font-medium text-fondo">El más completo</span>
        )}
      </div>

      <div className="mt-5 flex min-h-12 items-baseline gap-2">
        {PRECIOS[plan] ? (
          <>
            <span className="text-4xl font-semibold tracking-tight">{PRECIOS[plan]}</span>
            <span className="text-sm text-suave">por mes</span>
          </>
        ) : (
          <Falta>precio del plan {nombre}</Falta>
        )}
      </div>
      <p className="mt-2 text-[15px] text-suave">
        Unas {publicaciones * 4} publicaciones y {historias * 4} historias al mes
        {reels ? `, más ${plural(reels, "reel", "reels")}` : ""}.
      </p>

      <div className="mt-7 rounded-2xl bg-realce/70 p-4">
        <p className="text-xs font-medium text-suave">Una semana tipo</p>
        <div className="mt-3 grid grid-cols-7">
          {semanaTipo(plan).map((dia, i) => (
            <div key={i} className="flex flex-col items-center gap-2.5">
              <span className="text-[11px] font-medium text-suave">{DIAS[i]}</span>
              <span className="grid h-4 place-items-center">
                <Marca dia={dia} />
              </span>
            </div>
          ))}
        </div>
      </div>

      <ul className="mb-9 mt-7 flex flex-col gap-3 text-[15px]">
        {incluye.map((item) => (
          <li key={item} className="flex items-start gap-3">
            <Icono nombre="check" className="mt-0.5 size-4 shrink-0" />
            {item}
          </li>
        ))}
      </ul>

      <BotonInicio plan={plan} variante={destacado ? "primario" : "secundario"} className="mt-auto w-full">
        Elegir {nombre}
      </BotonInicio>
    </article>
  );
}

export function Planes() {
  return (
    <Seccion id="planes" titulo="Dos planes, según cuánto quieras publicar" bajada="Suscripción mensual.">
      <div className="grid gap-6 md:grid-cols-2">
        <Tarjeta plan="inicial" />
        <Tarjeta plan="avanzado" destacado />
      </div>
      <div className="mt-6 flex items-center justify-center gap-6 text-[13px] text-suave">
        <span className="flex items-center gap-2">
          <Marca dia="publicacion" /> Publicación
        </span>
        <span className="flex items-center gap-2">
          <Marca dia="historia" /> Historia
        </span>
      </div>
    </Seccion>
  );
}
