import { Icono } from "@/components/ui";
import { BotonInicio, botonLanding } from "./base";
import { ALBA, NOMBRE } from "./contenido";
import { AnimarAlVer } from "./efectos";

const CLAVES = [
  "Nunca te pedimos tu contraseña de Instagram",
  "Nada sale sin tu aprobación",
  "Para cualquier rubro",
];

// La publicación de Alba dentro del teléfono: se dibuja con HTML fijo (sin medir plantillas en el navegador) para
// que la portada cargue rápido. Usa los colores y las tipografías de la marca de ejemplo (contenido.ts).
function PostAlba() {
  const { marca, post } = ALBA;
  const c = marca.colores;
  const puntos = post.contenido.puntos ?? [];
  return (
    <div className="overflow-hidden rounded-[30px] bg-white text-tinta">
      <div className="flex items-center gap-2 px-3.5 pb-2.5 pt-3.5 text-xs font-semibold">
        <span
          aria-hidden
          className="grid size-7 place-items-center rounded-full text-[13px]"
          style={{ background: c.secundario, color: c.primario, fontFamily: '"Playfair Display Variable", serif' }}
        >
          A
        </span>
        {marca.usuario}
        <span aria-hidden className="ml-auto text-suave">
          ···
        </span>
      </div>
      <div className="flex aspect-[4/5] flex-col p-5" style={{ background: c.fondo, color: c.primario }}>
        {/* Rótulo y números en el color principal de la marca: el acento no llega al contraste mínimo en texto chico. */}
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em]" style={{ color: c.primario }}>
          {post.area}
        </p>
        <p
          className="mt-2.5 text-[25px] font-bold leading-[1.08]"
          style={{ fontFamily: '"Playfair Display Variable", serif' }}
        >
          {post.contenido.titulo}
        </p>
        <p className="mt-1.5 text-xs" style={{ fontFamily: '"Raleway Variable", sans-serif' }}>
          {post.contenido.bajada}
        </p>
        <ol className="mt-auto flex flex-col gap-2">
          {puntos.map((p, i) => (
            <li
              key={p.titulo}
              className="flex items-center gap-2.5 rounded-xl bg-white px-3 py-2 text-[13px]"
              style={{ fontFamily: '"Raleway Variable", sans-serif' }}
            >
              <b style={{ color: c.primario }}>{String(i + 1).padStart(2, "0")}</b>
              {p.titulo}
            </li>
          ))}
        </ol>
      </div>
      <p className="px-3.5 pb-4 pt-2.5 text-xs leading-relaxed">
        <b>Les gusta a 128 personas</b>
        <br />
        <b>{marca.usuario}</b> {post.contenido.titulo}
      </p>
    </div>
  );
}

// Globo de diálogo con la esquina del isotipo y una cola abajo. `lado` indica hacia dónde va la cola.
function Globo({ children, className, color, lado }: { children: React.ReactNode; className: string; color: string; lado: "izq" | "der" }) {
  return (
    <p
      className={`globo globo-${lado} absolute whitespace-nowrap px-4 py-3 font-[Poppins,system-ui,sans-serif] text-[14px] font-semibold leading-tight text-tinta shadow-[0_10px_24px_rgba(31,58,52,0.12)] sm:text-[15px] ${className}`}
      style={{ background: color }}
    >
      {children}
    </p>
  );
}

// Portada: texto a la izquierda y, a la derecha, el teléfono con una pieza real y la charla que resume el producto
// («¿Qué publico hoy?» → «Ya está armado» → «Aprobado»). El texto se ve desde el primer momento (es el LCP).
export function Portada() {
  return (
    <section id="inicio" className="overflow-hidden">
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 pb-16 pt-10 md:px-8 md:pb-24 md:pt-16 lg:grid-cols-[1.05fr_1fr] lg:gap-14">
        <div>
          <p className="inline-flex rounded-full bg-[var(--sol)] px-3 py-1.5 text-[13px] font-semibold text-tinta">
            Contenido para Instagram, cada mes
          </p>
          <h1 className="mt-5 text-balance text-[40px] leading-[1.04] tracking-[-0.03em] md:text-[64px]">
            Tu contenido de Instagram, <span className="text-[var(--coral-profundo)]">sin vueltas.</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed md:text-[19px]">
            {NOMBRE} planifica el mes y arma cada publicación, historia y reel con tu logo, tus colores y tu forma de
            hablar.
          </p>
          <p className="mt-3 max-w-xl text-lg leading-relaxed text-suave md:text-[19px]">
            Vos revisás, aprobás y publicás, sin pagarle a un community manager todos los meses.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <BotonInicio estilo="coral">
              Probar gratis
              <Icono nombre="flecha" className="size-4" />
            </BotonInicio>
            <a href="#planes" className={botonLanding("contorno")}>
              Ver planes
            </a>
          </div>
          <ul className="mt-8 flex flex-col gap-2.5 text-[15px] font-medium">
            {CLAVES.map((clave) => (
              <li key={clave} className="flex items-center gap-2.5">
                <span aria-hidden className="size-2.5 shrink-0 rounded-full bg-[var(--sol)]" />
                {clave}
              </li>
            ))}
          </ul>
        </div>

        <AnimarAlVer className="relative mx-auto flex w-full max-w-[480px] justify-center pb-16 pt-14">
          <span className="absolute right-[2%] top-6 size-[min(52vw,220px)] rounded-full bg-[var(--sol)]" />
          <div className="relative w-[min(68vw,300px)] rounded-[44px] bg-tinta p-3 shadow-[0_30px_60px_rgba(31,58,52,0.18)]">
            <PostAlba />
            <span className="punto-sol absolute -right-2 -top-2 size-[30px] rounded-full border-[5px] border-[var(--fondo)] bg-[var(--sol)]" />
          </div>
          <Globo color="var(--coral)" lado="izq" className="left-0 top-0 [--orden:0]">
            ¿Qué publico hoy?
          </Globo>
          <Globo color="#ffffff" lado="der" className="right-0 top-[41%] border border-linea [--orden:1]">
            Ya está armado. Revisalo.
          </Globo>
          <Globo color="var(--sol)" lado="izq" className="bottom-0 left-[4%] [--orden:2]">
            Aprobado ✓
          </Globo>
        </AnimarAlVer>
      </div>
    </section>
  );
}
