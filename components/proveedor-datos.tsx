"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { esDueno } from "@/lib/admin/es-dueno";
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
  // Elimina la pieza del todo; antes deja constancia en el historial.
  eliminarPieza(pieza: Pieza): void;
  // Anota un movimiento en el historial sin modificar la pieza (por ejemplo, una descarga).
  anotar(pieza: Pieza, accion: Accion, detalle?: string): void;
  // Borra la cuenta con sus piezas y su historial.
  eliminarEstudio(id: string): Promise<void>;
  restaurar(): Promise<void>;
}

// Anota la entrada a cada cuenta propia (para saber qué cuentas se usan), una vez por pestaña y por hora.
// No corre en la demostración ni cuando el dueño de Posty mira la cuenta de un cliente. Todo es silencioso.
function marcarEntrada(cuentas: string[]) {
  void (async () => {
    try {
      if (await esDueno()) return;
      for (const id of cuentas) {
        const clave = `posty:actividad:${id}`;
        try {
          const ultima = Number(sessionStorage.getItem(clave));
          if (ultima && Date.now() - ultima < 3_600_000) continue;
          sessionStorage.setItem(clave, String(Date.now()));
        } catch {
          // Sin almacenamiento de pestaña igual se intenta: la base ya limita a una vez por hora.
        }
        await repositorio.marcarActividad(id);
      }
    } catch {
      // nada
    }
  })();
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
          if (r) marcarEntrada(e.map((x) => x.id));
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
      eliminarPieza(pieza) {
        // El historial no tiene una acción propia para esto (la base no la admite): queda como "descartada" con el detalle.
        anotarEvento(pieza, "descartada", `Pieza eliminada: ${pieza.tema}`);
        setPiezas((lista) => lista.filter((x) => x.id !== pieza.id));
        repositorio.eliminarPieza(pieza.id).catch(() => void cargar());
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
