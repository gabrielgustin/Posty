"use client";

import { useEffect, useRef, useState } from "react";
import { clasesBoton } from "./base";

// Efectos de scroll de la landing. Reglas: ayudan a ubicarse o a decidir, no hay nada que
// secuestre el desplazamiento, y todo se apaga con "reducir movimiento" del sistema.

const reducirMovimiento = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

type Etiqueta = "div" | "li" | "article" | "header";

// Hace aparecer su contenido con un fundido y un leve ascenso cuando llega a la pantalla.
// Sin JavaScript, o con "reducir movimiento", el contenido está siempre visible. Lo que ya
// se ve al cargar no se esconde, para no producir parpadeos.
export function Revelar({
  como = "div",
  retraso = 0,
  className,
  children,
}: {
  como?: Etiqueta;
  retraso?: number;
  className?: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || reducirMovimiento()) return;
    if (el.getBoundingClientRect().top < window.innerHeight * 0.92) return;

    el.dataset.revelar = "oculto";
    const observador = new IntersectionObserver(
      ([entrada]) => {
        if (!entrada.isIntersecting) return;
        el.dataset.revelar = "visible";
        observador.disconnect();
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    observador.observe(el);
    return () => observador.disconnect();
  }, []);

  // La etiqueta cambia (div, li, article, header) pero se comporta igual: se tipa como div.
  const Etiqueta = como as "div";
  return (
    <Etiqueta ref={ref} className={className} style={{ "--retraso": `${retraso}ms` } as React.CSSProperties}>
      {children}
    </Etiqueta>
  );
}

// Barra de progreso de lectura, sombra de la barra superior y sección activa en el menú.
// No hay paralaje: mover elementos con el scroll se siente como un temblor en el celular.
export function EfectosScroll() {
  const progreso = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const cabecera = document.querySelector<HTMLElement>(".landing > header");
    let pendiente = false;

    const actualizar = () => {
      pendiente = false;
      const y = window.scrollY;
      const total = document.documentElement.scrollHeight - window.innerHeight;
      if (progreso.current) progreso.current.style.transform = `scaleX(${total > 0 ? Math.min(1, y / total) : 0})`;
      if (cabecera) cabecera.dataset.scrolled = String(y > 8);
    };
    const alMover = () => {
      if (pendiente) return;
      pendiente = true;
      requestAnimationFrame(actualizar);
    };
    actualizar();
    window.addEventListener("scroll", alMover, { passive: true });
    window.addEventListener("resize", alMover);

    // Sección activa: la que cruza la franja central de la pantalla.
    const enlaces = [...document.querySelectorAll<HTMLAnchorElement>('.landing > header nav a[href^="#"]')];
    const secciones = enlaces
      .map((a) => document.querySelector(a.getAttribute("href") ?? ""))
      .filter((s): s is Element => !!s);
    const observador = new IntersectionObserver(
      (entradas) => {
        for (const entrada of entradas) {
          if (!entrada.isIntersecting) continue;
          for (const a of enlaces) {
            if (a.getAttribute("href") === `#${entrada.target.id}`) a.dataset.activa = "true";
            else delete a.dataset.activa;
          }
        }
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    secciones.forEach((s) => observador.observe(s));

    return () => {
      window.removeEventListener("scroll", alMover);
      window.removeEventListener("resize", alMover);
      observador.disconnect();
    };
  }, []);

  return <div ref={progreso} aria-hidden className="barra-progreso" />;
}

// Botón fijo para el celular: aparece al pasar la portada y se esconde en los planes y en el pie,
// donde ya hay botones propios.
export function BarraInferior() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const cerca = new Set<Element>();
    const calcular = () => setVisible(window.scrollY > window.innerHeight * 0.9 && cerca.size === 0);

    const observador = new IntersectionObserver((entradas) => {
      for (const e of entradas) {
        if (e.isIntersecting) cerca.add(e.target);
        else cerca.delete(e.target);
      }
      calcular();
    });
    for (const el of [
      document.getElementById("planes"),
      document.querySelector(".landing footer"),
    ]) {
      if (el) observador.observe(el);
    }
    window.addEventListener("scroll", calcular, { passive: true });
    calcular();
    return () => {
      window.removeEventListener("scroll", calcular);
      observador.disconnect();
    };
  }, []);

  return (
    <div
      aria-hidden={!visible}
      className={`fixed inset-x-0 bottom-0 z-40 border-t border-linea bg-fondo/95 px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur transition-transform duration-300 md:hidden ${
        visible ? "translate-y-0" : "translate-y-full"
      }`}
    >
      <a href="#planes" tabIndex={visible ? 0 : -1} className={`${clasesBoton("primario")} w-full`}>
        Probá 1 mes gratis
      </a>
    </div>
  );
}

// Escena que se anima recién cuando entra en pantalla, una vez (los globos de la portada). Sin JavaScript o con
// "reducir movimiento" no se anima: se ve quieta desde el principio.
export function AnimarAlVer({ className, children }: { className?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || reducirMovimiento()) return;
    el.dataset.animar = "espera";
    const observador = new IntersectionObserver(
      ([entrada]) => {
        if (!entrada.isIntersecting) return;
        el.dataset.animar = "ya";
        observador.disconnect();
      },
      { threshold: 0.35 },
    );
    observador.observe(el);
    return () => observador.disconnect();
  }, []);
  return (
    <div ref={ref} className={className} aria-hidden>
      {children}
    </div>
  );
}
