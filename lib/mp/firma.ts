import { createHmac, timingSafeEqual } from "node:crypto";

// Verifica que un aviso (webhook) venga de Mercado Pago: la cabecera x-signature trae "ts=…,v1=…" y v1 es el
// HMAC-SHA256 del texto "id:<data.id>;request-id:<x-request-id>;ts:<ts>;" con el secreto del webhook.
// Si falta data.id o x-request-id, esa parte se omite del texto, como indica Mercado Pago.
// No se limita la antigüedad de ts: el aviso solo dice "mirá este id" y el estado real se pide siempre a la API.
export function verificarFirma(o: { secreto: string; firma: string | null; requestId: string | null; dataId: string | null }) {
  if (!o.secreto || !o.firma) return false;
  const partes = Object.fromEntries(
    o.firma.split(",").map((p) => {
      const i = p.indexOf("=");
      return [p.slice(0, i).trim(), p.slice(i + 1).trim()];
    }),
  );
  const { ts, v1 } = partes;
  if (!ts || !v1) return false;
  // Mercado Pago pide pasar a minúsculas el id cuando es alfanumérico.
  const id = o.dataId && /^[a-z0-9]+$/i.test(o.dataId) ? o.dataId.toLowerCase() : o.dataId;
  const texto = `${id ? `id:${id};` : ""}${o.requestId ? `request-id:${o.requestId};` : ""}ts:${ts};`;
  const esperado = createHmac("sha256", o.secreto).update(texto).digest("hex");
  const a = Buffer.from(esperado);
  const b = Buffer.from(v1);
  return a.length === b.length && timingSafeEqual(a, b);
}
