import type { Metadata } from "next";
import "@/components/landing/landing.css";
import { NOMBRE } from "@/components/landing/contenido";
import { Apartado, Falta, PaginaLegal } from "@/components/landing/legal";
import { SITIO } from "@/lib/sitio";

export const metadata: Metadata = {
  metadataBase: new URL(SITIO),
  title: "Términos y condiciones · Posty",
  alternates: { canonical: "/terminos" },
};

export default function Terminos() {
  return (
    <PaginaLegal titulo="Términos y condiciones" actualizado="octubre de 2026 (borrador)">
      <Apartado titulo="1. Quiénes somos y qué es el servicio">
        <p>
          {NOMBRE} es un servicio por suscripción que planifica y arma cada mes el contenido de redes sociales de tu marca
          (publicaciones, carruseles, historias y reels) para que lo revises, apruebes y publiques.
        </p>
        <p>
          Lo presta <Falta>razón social y CUIT</Falta>, con domicilio en <Falta>domicilio legal</Falta> (en adelante,
          &ldquo;{NOMBRE}&rdquo;). Al crear una cuenta aceptás estos términos.
        </p>
      </Apartado>

      <Apartado titulo="2. Tu cuenta">
        <ul>
          <li>Tenés que dar datos verdaderos y mantener tu contraseña en reserva.</li>
          <li>Sos responsable de lo que se hace desde tu cuenta.</li>
          <li>Cada cuenta corresponde a una marca. Si llevás varias, corresponde el plan para varias marcas.</li>
        </ul>
      </Apartado>

      <Apartado titulo="3. Planes, precio y cobro">
        <p>
          El servicio se cobra con una cuota mensual según el plan elegido. El precio vigente se te muestra antes de
          suscribirte. Si lo modificamos, te avisamos antes de que rija para tu próxima cuota.
        </p>
        <p>
          El cobro se hace de forma recurrente a través de Mercado Pago. {NOMBRE} no guarda los datos de tu tarjeta.
        </p>
        <p>
          No hay permanencia mínima. Podés pedir un cambio de plan cuando quieras, desde tu perfil; rige desde el próximo
          cobro mensual.
        </p>
        <p>
          <Falta>qué pasa si un cobro es rechazado (plazos antes de suspender la cuenta)</Falta>
        </p>
      </Apartado>

      <Apartado titulo="4. Cancelación y baja">
        <p>
          Podés pedir la baja cuando quieras, con el botón «Pedir la baja» de tu perfil. Se hace efectiva al final del período
          ya pagado, salvo lo que corresponda por tus derechos como consumidor. La baja no borra tus datos de inmediato: ver la Política de privacidad.
        </p>
        <p>
          <Falta>botón de arrepentimiento y plazos (revisar Ley 24.240 y Resolución 424/2020)</Falta>
        </p>
        <p>
          Podemos suspender una cuenta por falta de pago o por incumplir estos términos, avisándote por el medio de contacto
          que nos diste.
        </p>
      </Apartado>

      <Apartado titulo="5. Contenido generado con ayuda de inteligencia artificial">
        <p>
          Parte del contenido se genera con herramientas de inteligencia artificial a partir del perfil de tu marca. Es un{" "}
          <strong>borrador</strong>: nada se publica sin tu aprobación.
        </p>
        <ul>
          <li>Vos decidís qué se publica y sos responsable de revisar que sea correcto, veraz y adecuado para tu actividad.</li>
          <li>
            El chequeo de cumplimiento que hace {NOMBRE} es una ayuda, no un asesoramiento profesional ni legal. Si tu rubro
            tiene reglas de publicidad (por ejemplo salud o servicios jurídicos), la verificación final es tuya.
          </li>
          <li>La inteligencia artificial puede equivocarse; por eso la aprobación es siempre manual.</li>
        </ul>
      </Apartado>

      <Apartado titulo="6. Tu contenido y nuestros derechos">
        <p>
          Lo que cargás (logo, textos, datos de tu marca) sigue siendo tuyo. Nos das permiso para usarlo con el único fin de
          prestarte el servicio. Las piezas que se generan para tu cuenta las podés usar libremente en tus redes.
        </p>
        <p>
          La plataforma, su diseño y su código son de {NOMBRE} y no pueden copiarse ni revenderse sin autorización.
        </p>
      </Apartado>

      <Apartado titulo="7. Uso aceptable">
        <p>
          No podés usar el servicio para contenido ilegal, engañoso, que infrinja derechos de terceros o que atente contra
          la seguridad de la plataforma. Tampoco para revender el servicio sin acuerdo previo.
        </p>
      </Apartado>

      <Apartado titulo="8. Disponibilidad y cambios del servicio">
        <p>
          Trabajamos para que el servicio esté disponible, pero puede haber interrupciones por mantenimiento o por causas
          ajenas. Podemos mejorar o modificar funciones; si un cambio afecta de forma importante tu plan, te lo avisamos.
        </p>
      </Apartado>

      <Apartado titulo="9. Responsabilidad">
        <p>
          {NOMBRE} no responde por el resultado comercial de tus publicaciones ni por el contenido que decidas aprobar y
          publicar. Nuestra responsabilidad se limita, en la medida que la ley lo permita, a lo que pagaste en el último mes
          de servicio. <Falta>revisión legal de esta cláusula</Falta>
        </p>
      </Apartado>

      <Apartado titulo="10. Cambios en estos términos">
        <p>
          Si cambiamos estos términos, publicamos la nueva versión acá con su fecha y, si el cambio es importante, te
          avisamos por email.
        </p>
      </Apartado>

      <Apartado titulo="11. Ley aplicable y contacto">
        <p>
          Estos términos se rigen por las leyes de la República Argentina. Para cualquier controversia, los tribunales
          competentes son <Falta>jurisdicción</Falta>, sin perjuicio de tus derechos como consumidor. Para consultas
          escribinos a <Falta>email de contacto</Falta> o por WhatsApp.
        </p>
      </Apartado>
    </PaginaLegal>
  );
}
