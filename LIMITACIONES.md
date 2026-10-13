# Limitaciones de la demo

## Contenido legal

- **Los textos de ejemplo no fueron revisados por un abogado.** Son generales y cautelosos, pero mencionan datos concretos del derecho argentino (10 días para arrepentirse de una compra a distancia, garantía legal de 6 meses para productos nuevos y 3 para usados, qué cubre la cuota alimentaria, que el heredero responde por las deudas hasta el valor de lo que recibe, entre otros). Hay que verificarlos antes de mostrarlos a un estudio.
- **Las normas cambian.** Los ejemplos de derecho laboral y de alquileres evitan plazos y montos a propósito, porque son las áreas con más reformas recientes.
- **Los textos escritos por la IA también pueden tener errores.** Por eso el flujo obliga a que un abogado apruebe cada pieza.

## Chequeo de cumplimiento

- Funciona con una lista de frases y expresiones. Detecta las formulaciones típicas de promesas de resultado, testimonios, comparaciones y sensacionalismo, pero una frase redactada de otra manera puede pasar.
- Puede marcar de más: por ejemplo, cualquier mención a "un cliente" se considera testimonio.
- No evalúa si una afirmación legal es correcta.
- No contempla las reglas de publicidad de cada colegio profesional, que varían por jurisdicción.
- Fuera de los rubros regulados (jurídico, salud, contable) solo se revisa el lenguaje sensacionalista.

## Sin clave de IA (modo demo)

- Solo hay textos prearmados para los temas cargados en las dos cuentas de ejemplo, que son jurídicas. Para cualquier otro tema o rubro sale un texto general, y la pantalla lo avisa.
- El asistente del Generador entiende un conjunto acotado de pedidos: armar una pieza sobre un tema, acortar, cambiar el título o el cierre, pasar a otro formato, sumar hashtags y hacer otra versión. Ante otro pedido responde que no lo sabe interpretar.
- Del perfil solo se aplican el trato (de vos o de usted), la aclaración al pie, los hashtags fijos y el llamado a la acción. Las escalas de voz, las palabras propias, el público y los textos de referencia se usan únicamente con la IA conectada.
- Los ejemplos están escritos en un solo trato. Si una cuenta cambia de "vos" a "usted" (o al revés), pasa al texto general. El trato "de tú" usa los ejemplos de "vos".

## Con clave de IA

- La redacción y el chat con Claude están implementados pero no se probaron con una clave real durante el armado de la demo.
- No hay límite de uso: cada pieza y cada mensaje del chat consumen créditos de la clave cargada. "Completar el mes" hace un pedido por publicación.

## Mis datos, primeros pasos y ayuda

- "Eliminar mi cuenta" borra la cuenta, sus publicaciones, su historial y su contraseña **de este navegador**. No hay servidor: si la cuenta se creó o se copió en otro dispositivo, esa copia sigue ahí. La baja que alcanza a todos los dispositivos llega con la base de datos.
- "Descargar mis datos" entrega un JSON con el perfil, las publicaciones y el historial tal como están en este navegador.
- Los primeros pasos se tildan con los datos de la cuenta; "Descargá y publicá" se considera hecho cuando hay una descarga registrada o una pieza marcada como publicada. Los perfiles con avance de 50 % o más cuentan como completos.
- "Ayuda" abre WhatsApp con el número de ventas de la landing; no hay un centro de ayuda propio.

## Cuenta suspendida

- La suspensión la escribe el dueño desde `/admin` y el panel la muestra, pero en la demo **solo se aplica en el navegador**: los datos de las cuentas viven en el navegador de quien las usa, así que quien edite su almacenamiento local puede saltarla. Con backend, el estado se impone en el servidor y en la base (RLS), no en la pantalla.
- Quien entra al panel como dueño se reconoce por una cookie firmada que valida el servidor (`esDueno()`); ve la cuenta suspendida con un aviso y un botón para volver a Administración.

## Cuentas de referencia

- El perfil permite cargar hasta 10 cuentas de Instagram como referencia, pero **la app no lee lo que publican**: no hay conexión con Instagram para eso. Se usa lo que la marca escribe de cada una (qué le gusta y, opcionalmente, un texto pegado) y se le pasa a la IA como inspiración. Sin IA conectada no se usan.
- La IA tiene la instrucción de no copiar ni parafrasear de cerca lo que se le pasa.
- Leer las publicaciones de esas cuentas requeriría la API de Instagram de Meta, que exige una aplicación aprobada y permisos, y solo alcanza a cuentas profesionales. Queda para una etapa posterior.

## Planes y planificación

- "Completar el mes" genera lo que falta desde hoy hasta fin del mes que se está mirando. No corre solo al empezar el mes.
- Las historias no se redactan desde cero: acompañan a la publicación más cercana (un dato suelto, el aviso de que salió o la invitación a consultar).
- En semanas incompletas el cupo se prorratea.
- El plan se cambia a mano en el Perfil; no hay cobro ni bloqueo al superar el cupo.

## No repetir contenido

- La memoria son las piezas guardadas en la app. No hay forma todavía de cargar publicaciones anteriores de la cuenta de Instagram.
- En modo demo, "no repetir" significa otro título y otro orden de los puntos sobre el mismo texto base. Con IA se pide otro ángulo.
- El parecido entre temas se mide por palabras en común: dos temas dichos con palabras distintas no se detectan como el mismo.

## Reels e historias

- La vista previa en pantalla es animada. El video que se descarga es más simple: cada escena entra con un fundido y un acercamiento lento, sin la animación bloque por bloque.
- El video se graba dentro del navegador, en tiempo real: tarda lo mismo que dura (unos 15 segundos un reel) y hay que dejar la pestaña abierta y visible.
- Sale en 720 × 1280. El formato es MP4 en Chrome y Safari actuales; en navegadores que no lo permiten sale en WebM, que Instagram no acepta.
- No tiene audio ni voz: el guion queda para grabarla aparte.
- **Segunda etapa:** las escenas ya son componentes de React que se dibujan cuadro por cuadro, así que se pueden pasar a Remotion (`<Composition>` de 1080 × 1920, una `<Sequence>` por escena) y renderizar el MP4 en un servidor o en Remotion Lambda. Eso da calidad completa, animación idéntica a la vista previa y pista de audio.

## Imágenes

- Las piezas son tipográficas: no llevan fotos ni ilustraciones.
- Hay un diseño por formato, con tres combinaciones de color de la marca.
- El logo de Cambel está redibujado como aproximación. El real se sube desde Perfil → "Subir logo".
- Un logo subido se muestra tal cual sobre fondos oscuros y claros; si es blanco, no se va a ver en las láminas de fondo claro.
- Un título muy largo puede desbordar la plantilla. Los textos de la IA se piden con límite de caracteres, pero no se recortan.

## Datos y cuentas

- Los cambios se guardan en el navegador de cada dispositivo. No se comparten entre la computadora y el celular, y se pierden si se borran los datos del sitio.
- No hay ingreso con usuario y contraseña ni separación real entre cuentas: el selector deja ver cualquiera.
- El alta (`/alta`) crea la cuenta solo en el navegador de quien la hizo y el pago es simulado: no hay cobro real ni la cuenta existe en otro dispositivo. "Restaurar datos de ejemplo" borra esas cuentas.
- "Ya la publiqué" lo marca la persona: la app no verifica que la pieza esté en la red.
- El historial no registra quién hizo cada cosa, porque no hay usuarios.

## Publicación

- El horario sugerido depende solo del formato y del día de la semana. No usa estadísticas de la cuenta.
- No se conecta con Instagram ni con ninguna red: nada se publica ni se programa.
- No hay avisos por mail o WhatsApp cuando hay piezas para aprobar o publicar.

## Marca real

- La demo usa el nombre, los colores y las áreas de práctica públicas de Cambel. Antes de mostrársela a otro cliente conviene pasar a la cuenta ficticia o cargar la marca de ese cliente.
