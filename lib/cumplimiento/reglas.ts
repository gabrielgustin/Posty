import { rubroCanonico, tipoDeRubro } from "@/lib/rubros";
import type { Categoria } from "./index";

// Las expresiones se evalúan sobre el texto en minúsculas y sin tildes.
// Cada categoría tiene un juego de expresiones por tipo de negocio: lo que es un problema en un
// estudio jurídico no lo es en una tienda, y viceversa.

// A quién se compara la marca: cambia según el oficio.
const RIVALES: Record<string, { mejor: string; otros: string }> = {
  "Estudio jurídico": { mejor: "estudio|abogad|firma|equipo", otros: "estudios|abogados|abogadas|colegas|firmas" },
  "Estudio contable": { mejor: "estudio|contador|firma|equipo", otros: "estudios|contadores|contadoras|colegas|firmas" },
  salud: { mejor: "centro|clinica|consultorio|profesional|equipo|medic|odontolog|psicolog|terapeuta|veterinari|instituto|spa", otros: "centros|clinicas|consultorios|profesionales|colegas|medicos|terapeutas|odontologos|psicologos|veterinarias|institutos|spas" },
  finanzas: { mejor: "asesor|aseguradora|inmobiliaria|financiera|equipo|empresa|corredor", otros: "aseguradoras|inmobiliarias|financieras|asesores|empresas|colegas|corredores" },
  fitness: { mejor: "gimnasio|gym|centro|equipo|entrenador|profe|instituto|academia", otros: "gimnasios|gyms|centros|entrenadores|colegas|institutos|academias" },
  generico: { mejor: "equipo|profesional|empresa", otros: "profesionales|empresas|colegas" },
};

function rivalesDe(rubro?: string) {
  const canonico = rubroCanonico(rubro);
  const tipo = tipoDeRubro(rubro).id;
  return (canonico && RIVALES[canonico]) || RIVALES[tipo] || RIVALES.generico;
}

function promesa(rubro?: string): RegExp[] {
  const tipo = tipoDeRubro(rubro).id;
  const garantia = /\b(te |le |les )?garantiza(mos|do|da|dos|das|n)?\b/;
  const aseguramos = /\b(te|le|les) aseguramos\b/;
  const sinRiesgo = /\bsin riesgo(s)?\b/;
  if (tipo === "profesional") {
    const base = [
      garantia,
      /\b(100|cien) ?(%|por ciento)/,
      /\b(siempre )?ganamos\b/,
      /\bnunca perd(emos|imos)\b/,
      aseguramos,
      /\b(resultado|exito|cobro|triunfo)s? (asegurad|garantizad|segur)[oa]s?\b/,
      /\bcobr(as|a|aras|ara) seguro\b/,
      /\bseguro (vas a|va a) (ganar|cobrar)\b/,
      /\bindemnizacion mas alta\b/,
      sinRiesgo,
    ];
    if (rubroCanonico(rubro) === "Estudio contable") base.push(/\bevad(ir|imos|e|en)\b/, /\bsin pagar impuestos\b/);
    return base;
  }
  if (tipo === "salud") {
    return [
      garantia,
      aseguramos,
      sinRiesgo,
      /\b(100|cien) ?(%|por ciento) (seguro|garantizado|efectivo|asegurado|eficaz|de efectividad|de exito|libre de)/,
      /\b(resultado|exito)s? (asegurad|garantizad|segur)[oa]s?\b/,
      /\b(depilacion|solucion|resultado|tratamiento|eliminacion|cura|efecto)s? definitiv[oa]s?\b/,
      /\bdefinitivamente\b/,
      /\bpara siempre\b/,
      /\brejuvenec\w*/,
      /\bresultados? (inmediatos?|instantaneos?|rapidos?|visibles) (desde|en)\b/,
      /\bsin efectos (secundarios|adversos|colaterales)\b/,
    ];
  }
  if (tipo === "finanzas") {
    return [
      garantia,
      aseguramos,
      sinRiesgo,
      /\b(100|cien) ?(%|por ciento) (seguro|garantizado|asegurado|rentable)/,
      /\b(rentabilidad|rendimiento|ganancia|retorno|inversion|ingreso)s? (asegurad|garantizad|segur|fij)[oa]s?\b/,
      /\bduplic\w+ (tu|su|el) (dinero|capital|inversion)\b/,
      /\bseguro (vas a|va a) (ganar|cobrar|recuperar)\b/,
    ];
  }
  if (tipo === "fitness") {
    return [
      garantia,
      aseguramos,
      /\bsin esfuerzo\b/,
      /\b(baj|perd|adelgaz|quem)\w* (hasta )?\d+ ?(kilos?|kgs?)\b/,
      /\b(adelgaz|baj)\w+ (rapido|facil|sin)\b/,
      /\bresultados? (inmediatos?|instantaneos?|rapidos?|asegurad|garantizad)\w*/,
    ];
  }
  // Servicios y oficios: solo lo que suena a resultado asegurado.
  return [/\b(te |le |les )?garantiza(mos|n)? (el |los )?(resultado|exito)s?\b/, /\bresultados? (garantizad|asegurad)\w*/, /\bexito (garantizado|asegurado)\b/];
}

function testimonio(rubro?: string): RegExp[] {
  const tipo = tipoDeRubro(rubro).id;
  const base = [
    /\b(un|una|nuestr[oa]s?|otr[oa]) client[ea]s?\b/,
    /\btestimonio(s)?\b/,
    /\b(el|un) caso de (un|una|nuestr)/,
    /\bcaso(s)? (real(es)?|de exito)\b/,
    /\b(le|te|les) contamos el caso\b/,
  ];
  if (tipo === "profesional") return [...base, /\bgracias a (ellos|nosotros|el estudio|nuestro estudio)\b/];
  if (tipo === "fitness") return [...base, /\b(un|una|nuestr[oa]s?) (alumn[oa]|socio|socia)s?\b/, /\bgracias a (ellos|nosotros)\b/];
  return [...base, /\bgracias a (ellos|nosotros)\b/];
}

function comparacion(rubro?: string): RegExp[] {
  const r = rivalesDe(rubro);
  return [
    new RegExp(`\\b(el|los|la|las) mejor(es)? (${r.mejor})`),
    new RegExp(`\\botr[oa]s (${r.otros})\\b`),
    /\ba diferencia de (otros|otras|los demas|la competencia)\b/,
    /\bmejor(es)? que (otros|otras|los demas|la competencia|cualquier)/,
    /\b(numero|nro\.?|n[°º]) ?(1|uno)\b/,
    /\blider(es)? (en|del|de la)\b/,
    /\bla competencia\b/,
  ];
}

// "Imperdible" como adjetivo de un producto («el básico imperdible de tu placard») es lenguaje normal de
// venta; solo suena a presión cuando acompaña una oferta o una urgencia.
const IMPERDIBLE_DE_VENTA = [
  /\b(oferta|promo|promocion|descuento|precio|ocasion|oportunidad|sorteo|evento|beneficio)s? imperdibles?\b/,
  /\b(es|son|resulta|resultan|sera|seran|esta) imperdibles?\b/,
];

function sensacionalismo(rubro?: string): RegExp[] {
  const tipo = tipoDeRubro(rubro);
  const comun = [
    /\bno (lo )?vas a (poder )?creer\b/,
    /\bte estan (robando|estafando|mintiendo)\b/,
    /\blo que (nadie|ningun \w+) te (cuenta|dice)\b/,
    /\bultima oportunidad\b/,
    /\bantes de que sea tarde\b/,
    /\bno te lo pierdas\b/,
    /!{2,}/,
  ];
  if (tipo.regulado) {
    return [/\burgente\b/, /\b(imperdible|increible|impactante|escandal\w+)s?\b/, ...comun, ...(tipo.id === "finanzas" ? [/\boportunidad unica\b/] : [])];
  }
  return [...comun, ...IMPERDIBLE_DE_VENTA, /\boportunidad unica\b/, /\bescandal\w+/];
}

function salud(): RegExp[] {
  return [
    /\b(cura|curan|curamos|curas|sana|sanan|sanamos|elimina|eliminan|eliminamos|quita|quitan|quitamos|alivia|alivian|aliviamos)\b (el|la|los|las|tu|tus|su|sus|cualquier|todo|todos|todas)( \w+)? (dolor(es)?|lesion(es)?|enfermedad(es)?|artrosis|hernia|patologia|molestia|ansiedad|depresion|celulitis|arrugas|acne|estres)/,
    /\bcura (definitiv|total|garantizad)\w*/,
    /\b(trata|tratamos|trate) (cualquier|todas? las) (enfermedad|patologia)/,
    /\b(tratamiento|remedio|metodo|terapia|dieta|rutina)s? (milagros|infalible)\w*/,
    /\binfalible\w*/,
  ];
}

function antesYDespues(): RegExp[] {
  return [/\bantes ?(y|\/|-|vs\.?|o) ?despues\b/, /\bantes\/despues\b/];
}

export function patronesDe(categoria: Categoria, rubro?: string): RegExp[] {
  switch (categoria) {
    case "promesa":
      return promesa(rubro);
    case "testimonio":
      return testimonio(rubro);
    case "comparacion":
      return comparacion(rubro);
    case "sensacionalismo":
      return sensacionalismo(rubro);
    case "salud":
      return salud();
    case "antesydespues":
      return antesYDespues();
  }
}
