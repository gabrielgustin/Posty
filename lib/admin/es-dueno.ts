"use server";

import { haySesionAdmin } from "./sesion";

// Para que el panel de una cuenta sepa si quien mira es el dueño de Posty (por ejemplo, para
// no mostrarle la pantalla de cuenta suspendida). La respuesta sale de la cookie firmada del
// servidor: no hay nada que el cliente pueda falsificar desde el navegador.
export async function esDueno(): Promise<boolean> {
  return haySesionAdmin();
}
