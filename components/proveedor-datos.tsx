"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import estudiosDeEjemplo from "@/data/estudios.json";
import { repositorio, usaCuentaReal } from "@/lib/datos";
import { nuevoId } from "@/lib/texto";
import type { Accion, Estudio, Evento, Pieza } from "@/lib/tipos";

interface Datos {
  listo: boolean;
  // true si es una cuenta real (con sesión); false en la demostración pública.
  real: boolean;
  estudios: Estudio[];
  piezas: Pieza[];
  historial: Evento[];
  guardarEstudio(estudio: Estudio): void;
  // Guarda la pieza y, si se indica una acción, la anota en el historial.
  guardarPieza(pieza: Pieza, accion?: Accion, detalle?: string): void;
  // Anota un movimiento en el historial sin modificar la pieza (por ejemplo, una descarga).
  anotar(pieza: Pieza, accion: Accion, detalle?: string): void;
  // Borra la cuenta con sus piezas y su historial.
  eliminarEstudio(id: string): Promise<void>;
  restaurar(): Promise<void>;
}

const Contexto = createContext<Datos | null>(null);

export function ProveedorDatos({ children }: { children: React.ReactNode }) {
  const [listo, setListo] = useState(false);
  const [real, setReal] = useState(false);
  const [estudios, setEstudios] = useState<Estudio[]>([]);
  const [piezas, setPiezas] = useState<Pieza[]>([]);
  const [historial, setHistorial] = useState<Evento[]>([]);

  const cargar = useCallback(
    () =>
      Promise.all([
        repositorio.listarEstudios(),
        repositorio.listarPiezas(),
        repositorio.listarHistorial(),
        usaCuentaReal(),
      ]).then(
        ([e, p, h, r]) => {
          setReal(r);
          setEstudios(e);
          setPiezas(p);
          setHistorial(h);
          setListo(true);
        },
      ),
    [],
  );

  useEffect(() => {
    cargar();
  }, [cargar]);

  // Anota un movimiento en el historial de la cuenta.
  const anotarEvento = useCallback((pieza: Pieza, accion: Accion, detalle?: string) => {
    const evento: Evento = {
      id: nuevoId("h"),
      estudioId: pieza.estudioId,
      piezaId: pieza.id,
      tema: pieza.tema,
      formato: pieza.formato,
      accion,
      detalle,
      fecha: new Date().toISOString(),
    };
    setHistorial((lista) => [...lista, evento]);
    repositorio.registrarEvento(evento).catch(() => {});
  }, []);

  const valor = useMemo<Datos>(
    () => ({
      listo,
      real,
      estudios,
      piezas,
      historial,
      guardarEstudio(estudio) {
        setEstudios((lista) => lista.map((x) => (x.id === estudio.id ? estudio : x)));
        // Si la base rechaza el cambio, se vuelve a lo guardado en vez de dejar la pantalla mintiendo.
        repositorio.guardarEstudio(estudio).catch(() => void cargar());
      },
      guardarPieza(pieza, accion, detalle) {
        const actualizada = { ...pieza, actualizada: new Date().toISOString() };
        setPiezas((lista) =>
          lista.some((x) => x.id === pieza.id)
            ? lista.map((x) => (x.id === pieza.id ? actualizada : x))
            : [...lista, actualizada],
        );
        repositorio.guardarPieza(actualizada).catch(() => void cargar());
        if (accion) anotarEvento(actualizada, accion, detalle);
      },
      anotar(pieza, accion, detalle) {
        anotarEvento(pieza, accion, detalle);
      },
      async eliminarEstudio(id) {
        await repositorio.eliminarEstudio(id);
        setEstudios((lista) => lista.filter((e) => e.id !== id));
        setPiezas((lista) => lista.filter((p) => p.estudioId !== id));
        setHistorial((lista) => lista.filter((h) => h.estudioId !== id));
      },
      async restaurar() {
        await repositorio.restaurar();
        await cargar();
      },
    }),
    [listo, real, estudios, piezas, historial, cargar, anotarEvento],
  );

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useDatos() {
  const datos = useContext(Contexto);
  if (!datos) throw new Error("useDatos se usa dentro de <ProveedorDatos>");
  return datos;
}

// Estudio de la ruta actual (/[estudio]/…) y sus piezas.
export function useEstudio() {
  const { estudio: slug } = useParams<{ estudio: string }>();
  const datos = useDatos();
  const estudio = datos.estudios.find((e) => e.slug === slug) ?? null;
  const piezas = useMemo(
    () =>
      datos.piezas
        .filter((p) => p.estudioId === estudio?.id)
        .sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora)),
    [datos.piezas, estudio?.id],
  );
  const historial = useMemo(
    () => datos.historial.filter((h) => h.estudioId === estudio?.id),
    [datos.historial, estudio?.id],
  );
  return { ...datos, estudio, piezas, historial };
}

// Vuelve la demo a los datos de ejemplo. Pide confirmación porque borra las
// cuentas creadas en este navegador; si la cuenta que se estaba viendo era una de
// ellas, lleva a la primera cuenta de ejemplo en vez de dejar una pantalla vacía.
export function useRestaurarDemo() {
  const { restaurar } = useDatos();
  const router = useRouter();
  const { estudio: actual } = useParams<{ estudio: string }>();
  return async () => {
    const aviso =
      "Se van a borrar las cuentas que creaste en este navegador y los cambios que hiciste. ¿Volvemos a los datos de ejemplo?";
    if (!window.confirm(aviso)) return;
    await restaurar();
    if (!estudiosDeEjemplo.some((e) => e.slug === actual)) {
      router.push(`/${estudiosDeEjemplo[0].slug}/calendario`);
    }
  };
}
