"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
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
import { calcularCliente, mesDe, type Cliente } from "@/lib/admin/metricas";
import type { EstadoCuenta, Estudio, Plan } from "@/lib/tipos";

const hoy = () => new Date().toISOString().slice(0, 10);

// Une los datos de las cuentas con lo que el dueño anotó y calcula el estado de cada cliente.
export function useAdmin() {
  const datos = useDatos();
  const [admin, setAdmin] = useState<DatosAdmin | null>(null);
  // Se fija al cargar, en el navegador: así el render no depende del reloj.
  const [ahora, setAhora] = useState(0);

  useEffect(() => {
    // Después del primer render, para que servidor y navegador dibujen lo mismo.
    Promise.resolve().then(() => {
      setAdmin(leerAdmin());
      setAhora(Date.now());
    });
  }, []);

  const cambiar = useCallback((cambio: (previo: DatosAdmin) => DatosAdmin) => {
    setAdmin((previo) => {
      const siguiente = cambio(previo ?? { ajustes: AJUSTES_INICIALES, fichas: {} });
      guardarAdmin(siguiente);
      return siguiente;
    });
  }, []);

  const ajustes = admin?.ajustes ?? AJUSTES_INICIALES;
  const fichas = admin?.fichas;
  const listo = datos.listo && admin != null && ahora > 0;
  const mes = mesDe(new Date(ahora));

  const clientes = useMemo<Cliente[]>(() => {
    return datos.estudios.map((e) =>
      calcularCliente(e, e.estado ?? "activa", datos.piezas, datos.historial, ajustes, mes, ahora, fichas?.[e.slug]),
    );
  }, [datos.estudios, datos.piezas, datos.historial, fichas, ajustes, mes, ahora]);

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
      const texto = estado === "suspendida" ? "Dada de baja" : "Dada de alta";
      // El estado vive en la cuenta: es lo que lee el panel del cliente.
      datos.guardarEstudio({ ...estudio, estado });
      guardarFicha(estudio.slug, {
        movimientos: [{ fecha: hoy(), texto }, ...actual.movimientos],
      });
    },
    registrarCobro(estudio: Estudio, estado: "pagado" | "vencido") {
      const monto = ajustes.precios[estudio.plan];
      const cobro = { fecha: hoy(), monto, referencia: "manual", estado };
      guardarFicha(estudio.slug, {
        cobros: [cobro, ...ficha(estudio.slug).cobros],
        movimientos: [
          { fecha: hoy(), texto: estado === "pagado" ? "Cobro registrado" : "Cobro marcado como vencido" },
          ...ficha(estudio.slug).movimientos,
        ],
      });
    },
    cambiarPlan(estudio: Estudio, plan: Plan) {
      if (plan === estudio.plan) return;
      datos.guardarEstudio({ ...estudio, plan });
      guardarFicha(estudio.slug, {
        movimientos: [{ fecha: hoy(), texto: `Cambio de plan: ${estudio.plan} → ${plan}` }, ...ficha(estudio.slug).movimientos],
      });
    },
  };
}
