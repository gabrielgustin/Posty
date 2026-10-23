"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { useAdmin } from "@/components/admin/usar-admin";
import { Dato, EtiquetaCobro, EtiquetaCuenta, EtiquetaOrigen, Estimado, EtiquetaMovimiento, EtiquetaRentabilidad, haceCuanto } from "@/components/admin/comun";
import { Boton, CAMPO, EtiquetaEstado, Tarjeta } from "@/components/ui";
import { Confirmacion, CopiarAMano } from "@/components/confirmacion";
import { eliminarCuenta } from "@/app/admin/clientes/acciones";
import { PruebaCuenta } from "@/components/admin/prueba";
import { Selector } from "@/components/selector";
import { armarMensaje, enlaceWhatsAppCliente, MENSAJES, type TipoMensaje } from "@/lib/admin/mensajes";
import { CATEGORIAS_USO, dolares, NOMBRE_CATEGORIA, nombreMes, pesos } from "@/lib/admin/metricas";
import { formatoPesos, precioCm } from "@/lib/precios";
import { ESTADOS, FORMATOS, PLANES, type Estado, type Formato, type Plan } from "@/lib/tipos";

const fechaCorta = (iso: string) =>
  new Intl.DateTimeFormat("es-AR", { day: "numeric", month: "short" }).format(new Date(iso));

export function DetalleCliente() {
  const { slug } = useParams<{ slug: string }>();
  const { listo, mes, clientes, datos, ficha, guardarNota, cambiarEstado, cambiarPlan, cambiarPrueba, registrarCobro, registrarMensaje } =
    useAdmin();
  const [tipoMensaje, setTipoMensaje] = useState<TipoMensaje | "">("");
  const [textoMensaje, setTextoMensaje] = useState("");
  const [copiado, setCopiado] = useState(false);
  const [copiaManual, setCopiaManual] = useState(false);
  const [confirmando, setConfirmando] = useState<"activar" | "baja" | "eliminar" | null>(null);
  const [borrando, setBorrando] = useState(false);
  const [errorBorrado, setErrorBorrado] = useState("");

  if (!listo) return <p className="text-suave">Cargando…</p>;
  const c = clientes.find((x) => x.estudio.slug === slug);
  if (!c) {
    return (
      <div>
        <h1 className="text-2xl font-bold tracking-tight">No encontramos ese cliente</h1>
        <Link href="/admin" className="mt-4 inline-block font-semibold text-coral-profundo hover:underline">
          Volver a la lista
        </Link>
      </div>
    );
  }

  const { estudio } = c;
  const f = ficha(estudio.slug);
  const baja = c.estado === "suspendida";
  const enPrueba = c.estado === "prueba";
  const piezas = datos.piezas.filter((p) => p.estudioId === estudio.id);
  const eventos = datos.historial
    .filter((e) => e.estudioId === estudio.id)
    .sort((a, b) => b.fecha.localeCompare(a.fecha))
    .slice(0, 8);
  const porEstado = (Object.keys(ESTADOS) as Estado[]).map((e) => ({ e, n: piezas.filter((p) => p.estado === e).length }));
  const diferencia = c.consumo.usd - c.anterior.usd;
  const whatsapp = estudio.contacto.whatsapp.replace(/\D/g, "");

  // Entre el mes gratis y el cobro, el mensaje que más hace falta cambia: se sugiere el que corresponde.
  const sugerido: TipoMensaje = c.cobro === "vencido" && c.prueba?.fase !== "terminada" ? "cobro-vencido" : c.prueba ? "fin-del-mes-gratis" : "bienvenida";

  function elegirMensaje(tipo: TipoMensaje | "") {
    setTipoMensaje(tipo);
    setTextoMensaje(tipo ? armarMensaje(tipo, c!) : "");
  }

  function abrirWhatsApp() {
    const nombre = MENSAJES.find((m) => m.id === tipoMensaje)?.nombre ?? "Mensaje";
    registrarMensaje(estudio, `WhatsApp enviado: ${nombre}`);
    window.open(enlaceWhatsAppCliente(whatsapp, textoMensaje), "_blank", "noopener,noreferrer");
  }

  async function copiarMensaje() {
    try {
      await navigator.clipboard.writeText(textoMensaje);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      setCopiaManual(true);
    }
  }

  // Todo lo que pasó con la cuenta, de lo más nuevo a lo más viejo. La baja pedida por el cliente
  // vive en su cuenta, no en lo que anota el dueño: se suma acá para que se vea en el mismo lugar.
  const movimientos = [
    ...f.movimientos,
    ...(estudio.bajaSolicitada
      ? [{ fecha: estudio.bajaSolicitada, texto: "El cliente pidió la baja desde su perfil", tipo: "baja" as const }]
      : []),
  ].sort((a, b) => b.fecha.localeCompare(a.fecha));

  const activarCuenta = () => setConfirmando("activar");
  const darDeBaja = () => setConfirmando("baja");
  function confirmarCambio() {
    cambiarEstado(estudio, confirmando === "activar" ? "activa" : "suspendida");
    setConfirmando(null);
  }

  return (
    <div className="flex flex-col gap-8">
      {confirmando === "activar" && (
        <Confirmacion titulo={`¿Activar la cuenta de ${estudio.nombre}?`} confirmar="Activar" icono="check" onConfirmar={confirmarCambio} onCerrar={() => setConfirmando(null)}>
          Habilita reels, fondos con IA y fotos.
        </Confirmacion>
      )}
      {confirmando === "baja" && (
        <Confirmacion titulo={`¿Dar de baja a ${estudio.nombre}?`} confirmar="Dar de baja" onConfirmar={confirmarCambio} onCerrar={() => setConfirmando(null)}>
          Sus datos se conservan y podés darla de alta de nuevo cuando quieras.
        </Confirmacion>
      )}
      {confirmando === "eliminar" && (
        <Confirmacion
          titulo={`¿Eliminar la cuenta de ${estudio.nombre}?`}
          confirmar="Eliminar para siempre"
          ocupado={borrando}
          error={errorBorrado}
          onConfirmar={async () => {
            setBorrando(true);
            setErrorBorrado("");
            const r = await eliminarCuenta(estudio.id);
            if (r.ok) {
              window.location.assign("/admin"); // recarga completa: la lista se vuelve a leer sin esta cuenta
              return;
            }
            setBorrando(false);
            setErrorBorrado(r.error);
          }}
          onCerrar={() => setConfirmando(null)}
        >
          Se borran sus piezas, su historial y su acceso, y se cancela su cobro en Mercado Pago. No se puede deshacer.
        </Confirmacion>
      )}
      {copiaManual && <CopiarAMano titulo="Copiá el mensaje" texto={textoMensaje} onCerrar={() => setCopiaManual(false)} />}
      <div>
        <Link href="/admin" className="text-sm font-medium text-suave hover:text-tinta">
          ← Todos los clientes
        </Link>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight md:text-[28px]">{estudio.nombre}</h1>
            <p className="mt-1.5 flex flex-wrap items-center gap-2 text-[15px] text-suave">
              {estudio.rubro || estudio.bajada} · /{estudio.slug} · <EtiquetaOrigen revendedor={estudio.revendedor} /> <EtiquetaRentabilidad valor={c.rentabilidad} /> <EtiquetaCuenta estado={c.estado} />
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href={`/${estudio.slug}/calendario`}
              className="inline-flex min-h-10 items-center rounded-xl bg-coral px-4 font-titulo text-sm font-bold text-sobre-coral hover:brightness-95"
            >
              Entrar a su panel
            </Link>
            {enPrueba && <Boton onClick={activarCuenta}>Activar cuenta</Boton>}
            {baja ? (
              <Boton onClick={() => cambiarEstado(estudio, "activa")}>Dar de alta</Boton>
            ) : (
              <Boton onClick={darDeBaja}>Dar de baja</Boton>
            )}
          </div>
        </div>
      </div>

      {estudio.bajaSolicitada && (
        <p role="status" className="rounded-2xl border border-amber-400 bg-amber-50 p-4 text-sm text-amber-950 dark:bg-amber-400/10 dark:text-amber-100">
          <strong>Pidió la baja el {estudio.bajaSolicitada}.</strong> Seguí el cobro hasta el final del período pagado y
          después dala de baja desde acá.
        </p>
      )}

      {baja && (
        <p role="status" className="rounded-2xl border border-linea bg-realce p-4 text-sm">
          Esta cuenta está de baja: no suma al ingreso ni al consumo del resumen. Los números de abajo son los que tendría si estuviera activa.
        </p>
      )}

      {enPrueba && (
        <p role="status" className="rounded-2xl border border-violet-300 bg-violet-50 p-4 text-sm text-violet-950 dark:bg-violet-400/10 dark:text-violet-100">
          <strong>Cuenta en prueba.</strong> Puede generar textos, pero no reels, fondos con IA ni fotos inteligentes hasta que la actives.
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Dato
          titulo={`Costo de IA en ${nombreMes(mes).split(" de ")[0]}${c.consumo.real ? "" : " (estimado)"}`}
          valor={dolares(c.consumo.usd)}
          nota={
            c.consumo.real
              ? `${c.consumo.pedidos} pedidos${c.totalUsd != null ? ` · total desde siempre ${dolares(c.totalUsd)}` : ""}`
              : `${c.consumo.piezas} piezas y ${c.consumo.regeneraciones} ${c.consumo.regeneraciones === 1 ? "cambio pedido" : "cambios pedidos"}`
          }
        />
        <Dato
          titulo="Frente al mes anterior"
          valor={`${diferencia >= 0 ? "+" : "−"}${dolares(Math.abs(diferencia))}`}
          nota={`Antes: ${dolares(c.anterior.usd)}`}
        />
        <Dato titulo="Ingreso por mes" valor={pesos(c.ingreso)} nota={
            c.ingreso == null
              ? "Cargá el precio del plan en Tus clientes"
              : estudio.marcasContratadas
                ? `Multimarcas · ${estudio.marcasContratadas} marcas`
                : `Plan ${PLANES[estudio.plan].nombre}`
          }
        />
        <Dato
          titulo="Te deja"
          valor={pesos(c.margen)}
          nota={c.margenPct != null ? `${Math.round(c.margenPct)}% del ingreso` : "Falta precio o dólar"}
          alerta={c.rentabilidad === "perdida" || c.rentabilidad === "ajustar"}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Tarjeta className="p-5 md:p-6">
          <h2 className="text-lg font-semibold tracking-tight">Costo del mes por categoría{!c.consumo.real && <Estimado />}</h2>
          <ul className="mt-4 flex flex-col">
            {CATEGORIAS_USO.map((k) => (
              <li key={k} className="flex items-center justify-between border-t border-linea py-3 text-[15px] first:border-0">
                <span>{NOMBRE_CATEGORIA[k]}</span>
                <span className="tabular-nums text-suave">
                  {c.consumo.porCategoria[k].pedidos} pedidos · {dolares(c.consumo.porCategoria[k].usd)}
                </span>
              </li>
            ))}
          </ul>
          <h2 className="mt-6 text-lg font-semibold tracking-tight">Piezas por formato</h2>
          <ul className="mt-4 flex flex-col">
            {(Object.keys(FORMATOS) as Formato[]).map((fm) => (
              <li key={fm} className="flex items-center justify-between border-t border-linea py-3 text-[15px] first:border-0">
                <span>{FORMATOS[fm]}</span>
                <span className="tabular-nums text-suave">
                  {c.consumo.porFormato[fm].piezas}{!c.consumo.real && ` · ${dolares(c.consumo.porFormato[fm].usd)}`}
                </span>
              </li>
            ))}
            <li className="flex items-center justify-between border-t border-linea py-3 text-[15px]">
              <span>Cambios pedidos (vuelven a generar)</span>
              <span className="tabular-nums text-suave">{c.consumo.regeneraciones}</span>
            </li>
          </ul>
          <p className="mt-2 text-xs text-suave">
            {c.consumo.real
              ? "El costo es el gasto real registrado. El detalle por formato muestra solo la cantidad de piezas."
              : "Esta cuenta todavía no tiene uso medido: el costo es una estimación por cantidad de piezas."}
          </p>
        </Tarjeta>

        <Tarjeta className="p-5 md:p-6">
          <h2 className="text-lg font-semibold tracking-tight">Cómo viene usando la cuenta</h2>
          <p className="mt-1 text-sm text-suave">
            Última actividad: {haceCuanto(c.diasSinActividad).toLowerCase()}. {c.porRevisar} piezas esperan revisión.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {porEstado.map(({ e, n }) => (
              <span key={e} className="inline-flex items-center gap-2">
                <EtiquetaEstado estado={e} />
                <span className="tabular-nums text-sm">{n}</span>
              </span>
            ))}
          </div>
          {eventos.length > 0 && (
            <ul className="mt-5 flex flex-col text-sm">
              {eventos.map((e) => (
                <li key={e.id} className="flex gap-3 border-t border-linea py-2.5">
                  <span className="w-14 shrink-0 text-suave tabular-nums">{fechaCorta(e.fecha)}</span>
                  <span className="min-w-0 flex-1 truncate">{e.tema}</span>
                  <span className="text-suave">{e.accion}</span>
                </li>
              ))}
            </ul>
          )}
        </Tarjeta>
      </div>

      <Tarjeta className="p-5 md:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">Suscripción y cobros</h2>
            <p className="mt-1 text-sm text-suave">
              {c.desde ? `Cliente desde el ${c.desde}.` : "Sin fecha de alta registrada."} Cada cobro cubre
              30 días.
              {c.prueba && (
                <>
                  {" "}
                  <strong>
                    {c.prueba.fase === "terminada" ? "Terminó su mes gratis el" : "Mes gratis hasta el"}{" "}
                    {c.prueba.hasta.split("-").reverse().join("/")}
                  </strong>
                  : {c.prueba.fase === "terminada" ? "coordiná el cobro cuanto antes." : "escribile antes para coordinar el primer cobro."}
                </>
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <EtiquetaCobro cobro={c.cobro} proximo={c.proximoCobro} prueba={c.prueba} />
            <Boton onClick={() => registrarCobro(estudio, "pagado")}>Registrar cobro</Boton>
            <Boton variante="sutil" onClick={() => registrarCobro(estudio, "vencido")}>
              Marcar vencido
            </Boton>
          </div>
        </div>
        {f.cobros.length > 0 ? (
          <ul className="mt-4 flex flex-col text-sm">
            {f.cobros.map((x, i) => (
              <li key={i} className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-linea py-2.5">
                <span className="w-24 shrink-0 tabular-nums text-suave">{x.fecha}</span>
                <span className="tabular-nums">{pesos(x.monto)}</span>
                <span className="flex-1 text-suave">{x.referencia}</span>
                <span className={x.estado === "vencido" ? "font-semibold text-red-700 dark:text-red-300" : ""}>
                  {x.estado === "vencido" ? "Vencido" : "Pagado"}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-sm text-suave">Todavía no hay cobros registrados.</p>
        )}
        <p className="mt-3 text-xs text-suave">
          Los cobros que se crean al suscribirse son simulados; cuando esté Mercado Pago llegan solos.
        </p>
      </Tarjeta>

      <Tarjeta className="p-5 md:p-6">
        <h2 className="text-lg font-semibold tracking-tight">Escribirle por WhatsApp</h2>
        {whatsapp ? (
          <>
            <p className="mt-1 text-sm text-suave">
              Elegí un mensaje, editalo si querés y abrilo en WhatsApp. Queda anotado en los movimientos.
              {tipoMensaje === "" && (
                <>
                  {" "}
                  Para esta cuenta te sugerimos: <strong>{MENSAJES.find((m) => m.id === sugerido)?.nombre}</strong>.
                </>
              )}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {MENSAJES.map((m) => (
                <Boton
                  key={m.id}
                  variante={tipoMensaje === m.id ? "primario" : undefined}
                  onClick={() => elegirMensaje(m.id)}
                >
                  {m.nombre}
                </Boton>
              ))}
            </div>
            {tipoMensaje !== "" && (
              <>
                <textarea
                  value={textoMensaje}
                  onChange={(e) => setTextoMensaje(e.target.value)}
                  rows={5}
                  aria-label="Mensaje para el cliente"
                  className={`${CAMPO} mt-4 resize-y`}
                />
                <div className="mt-3 flex flex-wrap gap-2">
                  <Boton onClick={abrirWhatsApp}>Abrir en WhatsApp</Boton>
                  <Boton variante="sutil" onClick={copiarMensaje}>
                    {copiado ? "¡Copiado!" : "Copiar mensaje"}
                  </Boton>
                </div>
              </>
            )}
          </>
        ) : (
          <p className="mt-1 text-sm text-suave">
            Este cliente no cargó su WhatsApp. Pedíselo por email o completalo en su perfil.
          </p>
        )}
      </Tarjeta>

      <div className="grid gap-6 lg:grid-cols-2">
        <Tarjeta className="p-5 md:p-6">
          <h2 className="text-lg font-semibold tracking-tight">Plan y contacto</h2>
          <label className="mt-4 block text-sm font-medium">
            Plan de la cuenta
            <Selector
              valor={estudio.plan}
              onCambio={(plan) => cambiarPlan(estudio, plan)}
              className="mt-1.5"
              opciones={(Object.keys(PLANES) as Plan[]).map((p) => ({ valor: p, etiqueta: `${PLANES[p].nombre} · ${PLANES[p].resumen}` }))}
            />
          </label>
          {estudio.marcasContratadas && (
            <p className="mt-4 rounded-xl bg-realce px-3 py-2 text-sm">
              Plan Multimarcas: contrató <strong>{estudio.marcasContratadas} marcas</strong>, que a la tabla de
              precios son <strong>{formatoPesos(precioCm(estudio.marcasContratadas))}</strong> por mes.
            </p>
          )}
          <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-suave">Email</dt>
              <dd className="break-all font-medium">{estudio.contacto.email || "—"}</dd>
            </div>
            <div>
              <dt className="text-suave">WhatsApp</dt>
              <dd className="font-medium">
                {estudio.contacto.whatsapp ? (
                  <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noreferrer" className="underline underline-offset-4">
                    {estudio.contacto.whatsapp}
                  </a>
                ) : (
                  "—"
                )}
              </dd>
            </div>
            <div>
              <dt className="text-suave">Instagram</dt>
              <dd className="font-medium">{estudio.usuario ? `@${estudio.usuario}` : "—"}</dd>
            </div>
          </dl>
        </Tarjeta>

        <Tarjeta className="p-5 md:p-6">
          <h2 className="text-lg font-semibold tracking-tight">Notas internas</h2>
          <p className="mt-1 text-sm text-suave">Solo las ves vos. El cliente no las ve.</p>
          <textarea
            key={estudio.slug}
            defaultValue={f.nota}
            onBlur={(e) => guardarNota(estudio.slug, e.target.value)}
            rows={4}
            placeholder="Ej.: pidió un descuento, acordamos revisar en noviembre…"
            className={`${CAMPO} mt-3 resize-y`}
          />
        </Tarjeta>
      </div>

      <Tarjeta className="p-5 md:p-6">
        <h2 className="text-lg font-semibold tracking-tight">Movimientos de la cuenta</h2>
        <p className="mt-1 text-sm text-suave">Altas, cambios de plan, bajas, cobros y mensajes, del más nuevo al más viejo.</p>
        {movimientos.length > 0 ? (
          <ul className="mt-4 flex flex-col text-sm">
            {movimientos.map((m, i) => (
              <li key={i} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-linea py-2.5 first:border-0">
                <span className="w-24 shrink-0 text-suave tabular-nums">{m.fecha.split("-").reverse().join("/")}</span>
                <EtiquetaMovimiento tipo={m.tipo} />
                <span className="min-w-0 flex-1">{m.texto}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 text-sm text-suave">Todavía no hay movimientos.</p>
        )}
      </Tarjeta>

      {(enPrueba || estudio.pruebaHasta) && <PruebaCuenta key={estudio.pruebaHasta ?? "sin"} estudio={estudio} onGuardar={(h) => cambiarPrueba(estudio, h)} />}

      <Tarjeta className="border-red-300 p-5 md:p-6 dark:border-red-900">
        <h2 className="text-lg font-semibold tracking-tight">Eliminar la cuenta</h2>
        <p className="mt-1 text-sm text-suave">
          Borra la cuenta con todo lo suyo y cancela su cobro. Si solo querés pausarla, usá «Dar de baja»: sus datos se conservan.
        </p>
        <Boton
          className="mt-4"
          onClick={() => {
            setErrorBorrado("");
            setConfirmando("eliminar");
          }}
        >
          Eliminar cuenta
        </Boton>
      </Tarjeta>
    </div>
  );
}
