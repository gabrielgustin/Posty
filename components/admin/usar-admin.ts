"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useDatos } from "@/components/proveedor-datos";
import {
  AJUSTES_INICIALES,
  FICHA_VACIA,
  guardarAdmin,
  leerAdmin,
  type Ajustes,
  type DatosAdmin,
  type Ficha,
} from "@/lib/admin/almacen";
import {
  agregarCobroEnBase,
  guardarAjustesEnBase,
  guardarFichaEnBase,
  leerAdminDeBase,
  leerUsoDeBase,
} from "@/lib/admin/base";
import { calcularCliente, ingresoDe, mesDe, type Cliente, type UsoReal } from "@/lib/admin/metricas";
import { PLANES, type EstadoCuenta, type Estudio, type Plan } from "@/lib/tipos";

const hoy = () => new Date().toISOString().slice(0, 10);

// Une los datos de las cuentas con lo que el dueño anotó y calcula el estado de cada cliente.
export function useAdmin() {
  const datos = useDatos();
  const [admin, setAdmin] = useState<DatosAdmin | null>(null);
  // Se fija al cargar, en el navegador: así el render no depende del reloj.
  const [ahora, setAhora] = useState(0);

  // Gasto real de IA (uso_ia). Null en la demostración o si la lectura falla: se usa la estimación de respaldo.
  const [uso, setUso] = useState<UsoReal | null>(null);

  const actual = useRef<DatosAdmin | null>(null);
  const { listo: datosListos, real } = datos;

  // Con una cuenta real (sesión de administrador) se lee de la base; en la demostración, del navegador.
  useEffect(() => {
    if (!datosListos) return;
    let cancelado = false;
    (async () => {
      let cargado: DatosAdmin;
      try {
        cargado = real ? await leerAdminDeBase() : leerAdmin();
      } catch {
        cargado = leerAdmin();
      }
      if (cancelado) return;
      actual.current = cargado;
      setAdmin(cargado);
      setAhora(Date.now());
    })();
    return () => {
      cancelado = true;
    };
  }, [datosListos, real]);

  useEffect(() => {
    if (!datosListos || !real) return;
    let cancelado = false;
    leerUsoDeBase()
      .then((u) => !cancelado && setUso(u))
      .catch(() => {});
    return () => {
      cancelado = true;
    };
  }, [datosListos, real]);

  const cambiar = useCallback(
    (cambio: (previo: DatosAdmin) => DatosAdmin) => {
      const previo = actual.current ?? { ajustes: AJUSTES_INICIALES, fichas: {} };
      const siguiente = cambio(previo);
      actual.current = siguiente;
      setAdmin(siguiente);
      if (!real) {
        guardarAdmin(siguiente);
        return;
      }
      // Se guarda solo lo que cambió.
      const pendientes: Promise<void>[] = [];
      if (siguiente.ajustes !== previo.ajustes) pendientes.push(guardarAjustesEnBase(siguiente.ajustes));
      for (const [slug, f] of Object.entries(siguiente.fichas)) {
        const antes = previo.fichas[slug];
        if (f === antes) continue;
        if (!antes || f.nota !== antes.nota || f.movimientos !== antes.movimientos || f.desde !== antes.desde) {
          pendientes.push(guardarFichaEnBase(slug, f));
        }
        if (f.cobros.length > (antes?.cobros.length ?? 0)) pendientes.push(agregarCobroEnBase(slug, f.cobros[0]));
      }
      Promise.all(pendientes).catch(() => {
        // Si la base rechaza el cambio, se vuelve a lo guardado.
        leerAdminDeBase()
          .then((guardado) => {
            actual.current = guardado;
            setAdmin(guardado);
          })
          .catch(() => {});
      });
    },
    [real],
  );

  const ajustes = admin?.ajustes ?? AJUSTES_INICIALES;
  const fichas = admin?.fichas;
  const listo = datos.listo && admin != null && ahora > 0;
  const mes = mesDe(new Date(ahora));

  const clientes = useMemo<Cliente[]>(() => {
    return datos.estudios.map((e) =>
      calcularCliente(e, e.estado ?? "activa", datos.piezas, datos.historial, ajustes, mes, ahora, fichas?.[e.slug], uso),
    );
  }, [datos.estudios, datos.piezas, datos.historial, fichas, ajustes, mes, ahora, uso]);

  const ficha = (slug: string): Ficha => ({ ...FICHA_VACIA, ...fichas?.[slug] });

  const guardarFicha = (slug: string, parcial: Partial<Ficha>) =>
    cambiar((d) => ({ ...d, fichas: { ...d.fichas, [slug]: { ...FICHA_VACIA, ...d.fichas[slug], ...parcial } } }));

  return {
    listo,
    mes,
    ajustes,
    clientes,
    datos,
    ficha,
    guardarAjustes: (parcial: Partial<Ajustes>) => cambiar((d) => ({ ...d, ajustes: { ...d.ajustes, ...parcial } })),
    guardarNota: (slug: string, nota: string) => guardarFicha(slug, { nota }),
    cambiarEstado(estudio: Estudio, estado: EstadoCuenta) {
      const actual = ficha(estudio.slug);
      const texto =
        estado === "suspendida" ? "Dada de baja" : estudio.estado === "prueba" ? "Cuenta activada (salió de prueba)" : "Dada de alta de nuevo";
      // El estado vive en la cuenta: es lo que lee el panel del cliente.
      datos.guardarEstudio({ ...estudio, estado });
      guardarFicha(estudio.slug, {
        movimientos: [
          { fecha: hoy(), texto, tipo: estado === "suspendida" ? "baja" : "alta" },
          ...actual.movimientos,
        ],
      });
    },
    // `hasta` null = la prueba no vence. Solo la administración puede cambiarla (la base lo exige).
    cambiarPrueba(estudio: Estudio, hasta: string | null) {
      const { pruebaHasta: _anterior, ...resto } = estudio;
      datos.guardarEstudio(hasta ? { ...resto, pruebaHasta: hasta } : resto);
      guardarFicha(estudio.slug, {
        movimientos: [
          {
            fecha: hoy(),
            texto: hasta ? `Prueba hasta el ${hasta.split("-").reverse().join("/")}` : "Prueba sin vencimiento",
            tipo: "plan" as const,
          },
          ...ficha(estudio.slug).movimientos,
        ],
      });
    },
    registrarCobro(estudio: Estudio, estado: "pagado" | "vencido") {
      const monto = ingresoDe(estudio, ajustes);
      const cobro = { fecha: hoy(), monto, referencia: "manual", estado };
      guardarFicha(estudio.slug, {
        cobros: [cobro, ...ficha(estudio.slug).cobros],
        movimientos: [
          {
            fecha: hoy(),
            texto: estado === "pagado" ? "Cobro registrado" : "Cobro marcado como vencido",
            tipo: "cobro" as const,
          },
          ...ficha(estudio.slug).movimientos,
        ],
      });
    },
    cambiarPlan(estudio: Estudio, plan: Plan) {
      if (plan === estudio.plan) return;
      datos.guardarEstudio({ ...estudio, plan });
      guardarFicha(estudio.slug, {
        movimientos: [
          {
            fecha: hoy(),
            texto: `Cambio de plan: ${PLANES[estudio.plan].nombre} → ${PLANES[plan].nombre}`,
            tipo: "plan" as const,
          },
          ...ficha(estudio.slug).movimientos,
        ],
      });
    },
    // Deja anotado que se le escribió al cliente (por ejemplo, el aviso de cobro).
    registrarMensaje(estudio: Estudio, texto: string) {
      guardarFicha(estudio.slug, {
        movimientos: [{ fecha: hoy(), texto, tipo: "mensaje" as const }, ...ficha(estudio.slug).movimientos],
      });
    },
  };
}
