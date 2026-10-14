import { formatoPesos } from "@/lib/precios";
import type { Cliente } from "./metricas";

// Mensajes de WhatsApp ya armados para los momentos de la relación con el cliente.
// El dueño los puede editar antes de enviarlos; acá solo se arma el texto de partida.
export type TipoMensaje = "bienvenida" | "fin-del-mes-gratis" | "cobro-vencido";

export const MENSAJES: { id: TipoMensaje; nombre: string }[] = [
  { id: "bienvenida", nombre: "Bienvenida" },
  { id: "fin-del-mes-gratis", nombre: "Aviso de cobro (termina el mes gratis)" },
  { id: "cobro-vencido", nombre: "Recordatorio de cobro vencido" },
];

const fecha = (iso: string) => iso.split("-").reverse().join("/");

export function armarMensaje(tipo: TipoMensaje, c: Cliente): string {
  const { estudio, ingreso, prueba } = c;
  const precio = ingreso != null ? formatoPesos(ingreso) : "el valor de tu plan";
  const nombre = estudio.nombre;

  if (tipo === "bienvenida") {
    return `¡Hola! Te damos la bienvenida a Posty. Ya está lista la cuenta de ${nombre}: entrás con tu email desde www.posty.com.ar/ingresar. Tu primer mes es gratis${
      prueba ? ` (hasta el ${fecha(prueba.hasta)})` : ""
    }. Cualquier duda, escribime por acá.`;
  }
  if (tipo === "fin-del-mes-gratis") {
    return `¡Hola! Te escribo de Posty. Tu mes gratis de ${nombre} ${
      prueba ? `termina el ${fecha(prueba.hasta)}` : "está por terminar"
    }. Si querés seguir, el plan es de ${precio} por mes y se paga con Mercado Pago. Sin permanencia: si preferís no continuar, no se te cobra nada. ¿Seguimos?`;
  }
  return `¡Hola! Te escribo de Posty. Figura pendiente el pago de la cuota mensual de ${nombre} (${precio}). Cuando puedas, avisame y te paso el link de Mercado Pago. Si preferís pedir la baja, lo hacés desde tu perfil, sin problema.`;
}

export function enlaceWhatsAppCliente(numero: string, texto: string) {
  const limpio = numero.replace(/\D/g, "");
  return `https://wa.me/${limpio}?text=${encodeURIComponent(texto)}`;
}
