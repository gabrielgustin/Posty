import type { Metadata } from "next";
import "@/components/landing/landing.css";
import { NOMBRE } from "@/components/landing/contenido";
import { Apartado, Falta, PaginaLegal } from "@/components/landing/legal";
import { SITIO } from "@/lib/sitio";

export const metadata: Metadata = {
  metadataBase: new URL(SITIO),
  title: "Política de privacidad · Posty",
  alternates: { canonical: "/privacidad" },
};

export default function Privacidad() {
  return (
    <PaginaLegal titulo="Política de privacidad" actualizado="octubre de 2026 (borrador)">
      <Apartado titulo="1. Quién es responsable de tus datos">
        <p>
          El responsable es <Falta>razón social y CUIT</Falta>, con domicilio en <Falta>domicilio legal</Falta>. Si tenés
          preguntas sobre tus datos, escribinos a <Falta>email de contacto</Falta>.
        </p>
      </Apartado>

      <Apartado titulo="2. Qué datos guardamos">
        <ul>
          <li>
            <strong>De tu cuenta:</strong> email y contraseña (guardada de forma protegida).
          </li>
          <li>
            <strong>De tu marca:</strong> nombre, rubro, logo, colores, tono de voz, público, temas y datos de contacto que
            vos cargues.
          </li>
          <li>
            <strong>De tu contenido:</strong> las piezas del calendario, sus versiones, comentarios y el historial de
            aprobaciones.
          </li>
          <li>
            <strong>De uso:</strong> cuánto consume tu cuenta del servicio, para mantener los topes de tu plan y la calidad.
          </li>
          <li>
            <strong>De pago:</strong> el estado de tu suscripción. Los datos de tu tarjeta los procesa Mercado Pago y no
            pasan por {NOMBRE}.
          </li>
        </ul>
        <p>
          <strong>No guardamos datos personales de tus clientes finales</strong> ni de quienes te siguen en redes.
        </p>
      </Apartado>

      <Apartado titulo="3. Para qué los usamos">
        <ul>
          <li>Prestarte el servicio: armar, mostrar y entregar tu contenido.</li>
          <li>Cobrar tu suscripción y avisarte lo importante de tu cuenta.</li>
          <li>Mejorar y mantener la plataforma y cuidar su seguridad.</li>
        </ul>
        <p>No vendemos tus datos ni los usamos para publicidad de terceros.</p>
      </Apartado>

      <Apartado titulo="4. Con quién los compartimos">
        <p>Para dar el servicio usamos proveedores que tratan datos en nuestro nombre:</p>
        <ul>
          <li>Alojamiento y base de datos: <Falta>proveedores confirmados (por ejemplo Vercel y Supabase)</Falta>.</li>
          <li>
            Inteligencia artificial: el perfil de tu marca y el pedido de contenido se envían al proveedor de IA para
            generar los textos. <Falta>proveedor y condiciones de uso de datos</Falta>
          </li>
          <li>Pagos: Mercado Pago.</li>
          <li>Envío de emails: <Falta>proveedor</Falta>.</li>
        </ul>
        <p>Algunos de estos proveedores pueden estar en otros países.</p>
      </Apartado>

      <Apartado titulo="5. Cuánto tiempo los conservamos">
        <p>
          Mientras tengas la cuenta activa. Si pedís la baja, conservamos tus datos por un tiempo razonable por si querés
          volver y luego los eliminamos. <Falta>plazo de conservación</Falta> Podés pedir que los borremos antes.
        </p>
      </Apartado>

      <Apartado titulo="6. Tus derechos">
        <p>
          Podés acceder a tus datos, corregirlos, pedir que los eliminemos y llevarte una copia. Escribinos y lo gestionamos.
          La Agencia de Acceso a la Información Pública es el órgano de control de la Ley 25.326 y atiende denuncias y
          reclamos por incumplimientos.
        </p>
      </Apartado>

      <Apartado titulo="7. Cookies y almacenamiento en tu navegador">
        <p>
          Usamos el almacenamiento del navegador y una cookie de sesión para mantenerte dentro de tu cuenta y recordar
          preferencias como el modo oscuro. No usamos cookies de publicidad.
        </p>
      </Apartado>

      <Apartado titulo="8. Cambios en esta política">
        <p>Si la modificamos, publicamos la nueva versión acá con su fecha.</p>
      </Apartado>
    </PaginaLegal>
  );
}
