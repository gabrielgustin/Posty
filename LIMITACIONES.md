# Limitaciones de la demo

## Contenido legal

- **Los textos de ejemplo no fueron revisados por un abogado.** Son generales y cautelosos, pero mencionan datos concretos del derecho argentino (10 días para arrepentirse de una compra a distancia, garantía legal de 6 meses para productos nuevos y 3 para usados, qué cubre la cuota alimentaria, que el heredero responde por las deudas hasta el valor de lo que recibe, entre otros). Hay que verificarlos antes de mostrarlos a un estudio.
- **Las normas cambian.** Los ejemplos de derecho laboral y de alquileres evitan plazos y montos a propósito, porque son las áreas con más reformas recientes.
- **Los textos escritos por la IA también pueden tener errores.** Por eso el flujo obliga a que un abogado apruebe cada pieza.

## Chequeo de cumplimiento

- Funciona con una lista de frases y expresiones. Detecta las formulaciones típicas de promesas de resultado, testimonios, comparaciones y sensacionalismo, pero una frase redactada de otra manera puede pasar.
- Puede marcar de más: por ejemplo, cualquier mención a "un cliente" se considera testimonio.
- No evalúa si una afirmación legal es correcta.
- No contempla las reglas de publicidad de cada colegio de abogados, que varían por jurisdicción.

## Textos sin clave de IA

- Solo hay textos prearmados para los temas permitidos de los dos estudios. Para cualquier otro tema sale un texto general, y la pantalla lo avisa.
- "Pedir cambios" entiende pocas indicaciones: acortar, aclarar que cada situación se evalúa en particular y cambiar el título.
- Cada ejemplo está escrito en un solo trato (de vos o de usted). Si se cambia el tono del estudio en el Perfil, los ejemplos pasan al texto general.

## Textos con clave de IA

- El camino con Claude está implementado pero no se probó con una clave real durante el armado de la demo.
- No hay límite de uso: cada pieza generada consume créditos de la clave cargada.

## Reels e historias

- La vista previa en pantalla es animada. El video que se descarga es más simple: cada escena entra con un fundido y un acercamiento lento, sin la animación bloque por bloque.
- El video se graba dentro del navegador, en tiempo real: tarda lo mismo que dura (unos 15 segundos un reel) y hay que dejar la pestaña abierta y visible.
- Sale en 720 × 1280. El formato es MP4 en Chrome y Safari actuales; en navegadores que no lo permiten sale en WebM, que Instagram no acepta.
- No tiene audio ni voz: el guion queda para grabarla aparte.
- **Segunda etapa:** las escenas ya son componentes de React que se dibujan cuadro por cuadro, así que se pueden pasar a Remotion (`<Composition>` de 1080 × 1920, una `<Sequence>` por escena) y renderizar el MP4 en un servidor o en Remotion Lambda. Eso da calidad completa, animación idéntica a la vista previa y pista de audio.

## Imágenes

- Las piezas son tipográficas: no llevan fotos ni ilustraciones.
- Hay un diseño por formato, con dos combinaciones de color.
- El logo de Cambel está redibujado como aproximación. El real se sube desde Perfil → "Subir logo".
- Un logo subido se muestra tal cual sobre fondos oscuros y claros; si es blanco, no se va a ver en las láminas de fondo claro.
- Un título muy largo puede desbordar la plantilla. Los textos de la IA se piden con límite de caracteres, pero no se recortan.

## Datos y cuentas

- Los cambios se guardan en el navegador de cada dispositivo. No se comparten entre la computadora y el celular, y se pierden si se borran los datos del sitio.
- No hay ingreso con usuario y contraseña ni separación real entre estudios: el selector deja ver cualquiera.
- No hay alta de estudios nuevos, planes ni cobros.
- El historial no registra quién hizo cada cosa, porque no hay usuarios.

## Calendario y publicación

- El calendario del mes viene cargado; la demo no arma sola un mes nuevo.
- El horario sugerido depende solo del formato y del día de la semana. No usa estadísticas de la cuenta.
- No se conecta con Instagram ni con ninguna red: nada se publica ni se programa.
- No hay avisos por mail o WhatsApp cuando hay piezas para aprobar.

## Marca del estudio real

- La demo usa el nombre, los colores y las áreas de práctica públicas de Cambel. Antes de mostrársela a otro estudio conviene pasar al estudio ficticio o cargar la marca de ese estudio.
