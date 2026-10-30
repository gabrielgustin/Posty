"use client";

import { useEffect } from "react";

// Los campos de texto largo (textarea) crecen con lo que se escribe, así nunca tienen una barra de desplazamiento propia.
// Los que tienen un alto máximo (como el campo de los chats) crecen hasta ese tope y desde ahí sí se desplazan.
function ajustar(el: HTMLTextAreaElement) {
  if (!el.isConnected || el.offsetParent === null) return; // oculto: no se puede medir
  const estilo = getComputedStyle(el);
  const tope = parseFloat(estilo.maxHeight);
  el.style.resize = "none";
  el.style.overflowY = "hidden";
  el.style.height = "auto";
  const borde = el.offsetHeight - el.clientHeight;
  const alto = el.scrollHeight + borde;
  el.style.height = `${Number.isFinite(tope) ? Math.min(alto, tope) : alto}px`;
  if (Number.isFinite(tope) && alto > tope) el.style.overflowY = "auto";
}

export function TextareasQueCrecen() {
  useEffect(() => {
    const todos = () => document.querySelectorAll<HTMLTextAreaElement>("textarea");
    const alEscribir = (e: Event) => e.target instanceof HTMLTextAreaElement && ajustar(e.target);
    document.addEventListener("input", alEscribir);
    // Lo que cambia sin que se escriba (un campo que se llena solo, una ventana que se abre, un cambio de ancho).
    const revisar = () => {
      for (const t of todos()) if (t.scrollHeight > t.clientHeight + 1 || t.style.height === "") ajustar(t);
    };
    const reloj = window.setInterval(revisar, 400);
    window.addEventListener("resize", revisar);
    return () => {
      document.removeEventListener("input", alEscribir);
      window.clearInterval(reloj);
      window.removeEventListener("resize", revisar);
    };
  }, []);
  return null;
}
