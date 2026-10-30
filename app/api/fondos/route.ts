import { autorizarIA, respuestaSinCupo, type ResultadoFondoIA } from "@/lib/ia/acceso";
import { anotarError, protegerRuta } from "@/lib/ia/errores";
import { leerJSON, LIMITES } from "@/lib/ia/cuerpo";
import { falDisponible } from "@/lib/ia/fal";
import {
  aprobada,
  dataUrlDe,
  EXTENSION,
  generarFondo,
  limpiarDescripcion,
  promptDeFondo,
  revisarFondo,
  TAMANO_CUADRADO,
  TAMANOS,
} from "@/lib/ia/fondo-ia";
import { iaDisponible } from "@/lib/ia/openrouter";
import type { Formato } from "@/lib/tipos";

// Fondo de portada con IA (plan Imparable). Por clic hace hasta 2 intentos: reserva el cupo, genera la
// imagen, la revisa con Haiku y cierra la reserva con el resultado y el costo. Si se aprueba, la guarda
// en la carpeta de la cuenta. El navegador no manda ningún prompt: solo formato y descripción; la marca sale de la base.
export const maxDuration = 60;

const INTENTOS_POR_CLIC = 2;
// Un intento (imagen + revisión) puede tardar hasta ~25 s; si queda menos, no se empieza otro.
const MARGEN_MS = 25_000;
const PRESUPUESTO_MS = 55_000;
const FORMATOS: Formato[] = ["post", "carrusel", "historia", "reel"];
const HEX = /^#[0-9a-fA-F]{6}$/;

const fallo = (estado: number, error: string) => Response.json({ error }, { status: estado });

async function manejar(request: Request): Promise<Response> {
  const inicio = Date.now();
  const lectura = await leerJSON(request, LIMITES.fondos);
  if (!lectura.ok) return lectura.respuesta;
  const c = lectura.dato as Record<string, unknown> | null;
  if (!c) return fallo(400, "Faltan datos.");
  if (!FORMATOS.includes(c.formato as Formato)) return fallo(400, "Formato desconocido.");
  const formato = c.formato as Formato;
  const cuadrado = c.cuadrado === true;

  const descripcion = limpiarDescripcion(c.descripcion);

  if (!iaDisponible() || !falDisponible()) {
    return Response.json({ aviso: "Los fondos con IA todavía no están conectados.", disponible: false }, { status: 503 });
  }

  // El cupo lo reserva la base en cada intento (reservar_fondo_ia): acá no se descuenta del tope de texto.
  const acceso = await autorizarIA(request, c.cuentaId, "fondo-ia", { cobra: "ninguno" });
  if (!acceso.ok) return acceso.respuesta;
  if (!acceso.sesion) return fallo(401, "Ingresá a tu cuenta para usar la inteligencia artificial.");

  // El rubro y los colores salen del perfil guardado en la base, no de lo que mande el navegador.
  const guardado = (acceso.estudio ?? acceso.perfil ?? {}) as { rubro?: unknown; colores?: Record<string, unknown> };
  const coloresBase = guardado.colores ?? {};
  const marca = {
    rubro: typeof guardado.rubro === "string" ? guardado.rubro.slice(0, 120) : "",
    colores: [coloresBase.primario, coloresBase.secundario, coloresBase.acento].filter(
      (x): x is string => typeof x === "string" && HEX.test(x),
    ),
  };

  // El tope sale de la base (privado.tope); cero significa que el plan o el estado de la cuenta no lo incluyen.
  const topes = await acceso.topes();
  if (!topes) return fallo(503, "No pudimos comprobar tu uso del mes. Probá de nuevo.");
  if (topes.fondo.tope === 0) return respuestaSinCupo(acceso, "fondo", topes.fondo);
  const tope = topes.fondo.tope;
  const techo = tope * 3;
  const prompt = promptDeFondo(marca, formato, descripcion);
  const tamano = cuadrado ? TAMANO_CUADRADO : TAMANOS[formato];

  const motivos: string[] = []; // por qué la revisión rechazó cada intento, para poder corregir el pedido
  for (let n = 0; n < INTENTOS_POR_CLIC; n++) {
    if (n > 0 && Date.now() - inicio > PRESUPUESTO_MS - MARGEN_MS) break;

    const id = await acceso.reservarFondoIA(tope, techo);
    if (id === null) {
      const estado = await acceso.estadoFondosIA();
      if (!estado) return fallo(503, "No pudimos comprobar tu uso del mes. Probá de nuevo.");
      return fallo(429, estado.aceptados >= tope ? "Llegaste al tope de fondos con IA de este mes." : "Se agotaron los intentos de este mes.");
    }

    let resultado: ResultadoFondoIA = "fondo-ia-fallo";
    let costo = 0;
    const inicioIntento = Date.now();
    try {
      const fondo = await generarFondo(prompt, formato, tamano);
      costo = fondo.costoUsd;
      const { revision, uso } = await revisarFondo(dataUrlDe(fondo.bytes, fondo.tipo));
      costo += uso.costoUsd;
      if (revision && aprobada(revision)) {
        const url = await acceso.subir(`fondo-ia-${crypto.randomUUID()}.${EXTENSION[fondo.tipo]}`, fondo.bytes, fondo.tipo);
        if (url) {
          resultado = "fondo-ia";
          await acceso.cerrarFondoIA(id, resultado, costo);
          const estado = await acceso.estadoFondosIA();
          const usados = estado?.aceptados ?? 0;
          return Response.json({
            src: url,
            semilla: fondo.semilla,
            prompt,
            tono: revision.tono,
            usados,
            tope,
            intentosRestantes: Math.max(0, techo - (estado?.intentos ?? 0)),
          });
        }
      } else if (revision) {
        resultado = "fondo-ia-rechazado";
        motivos.push(revision.motivo);
      }
    } catch (e) {
      anotarError(e, { ms: Date.now() - inicioIntento });
      console.error("[fondos] intento", e instanceof Error ? e.message : e);
    }
    await acceso.cerrarFondoIA(id, resultado, costo);
  }

  return Response.json(
    { error: `No logramos un fondo que sirva esta vez. Probá de nuevo o cambiá la descripción.${motivos[0] ? ` (${motivos[0]})` : ""}`, motivos },
    { status: 502 },
  );
}

export const POST = protegerRuta(manejar);
