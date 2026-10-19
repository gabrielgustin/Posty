# Limitaciones

Lo que está pendiente de construir está en [`docs/ARQUITECTURA.md`](docs/ARQUITECTURA.md) ("Pendiente"). Acá, lo que el producto no hace hoy.

## Contenido legal

- **Los textos de ejemplo y los legales (`/terminos`, `/privacidad`) no fueron revisados por un abogado.** Los ejemplos mencionan datos concretos del derecho argentino (plazos de arrepentimiento, garantías, cuota alimentaria, responsabilidad del heredero): verificarlos antes de mostrarlos a un estudio.
- **Las normas cambian.** Los ejemplos de derecho laboral y de alquileres evitan plazos y montos a propósito.
- **Los textos de la IA también pueden tener errores.** Por eso cada pieza la aprueba una persona antes de salir.

## Chequeo de cumplimiento

- Funciona con una lista de frases y expresiones: detecta formulaciones típicas de promesas de resultado, testimonios, comparaciones y sensacionalismo, pero una frase redactada distinto puede pasar.
- Puede marcar de más (cualquier mención a "un cliente" cuenta como testimonio).
- No evalúa si una afirmación legal es correcta ni contempla reglas de cada colegio profesional.
- Fuera de los rubros regulados (jurídico, salud, contable) solo revisa lenguaje sensacionalista.

## Sin clave de IA (banco de ejemplos)

- Hay textos prearmados solo para los temas de la cuenta de ejemplo (jurídica). Para otro tema o rubro sale un texto general y la pantalla lo avisa.
- El asistente entiende un conjunto acotado de pedidos: armar una pieza, acortar, cambiar título o cierre, pasar a otro formato, sumar hashtags y hacer otra versión.
- Del perfil solo se aplican el trato, la aclaración al pie, los hashtags fijos y el llamado a la acción; escalas de voz, palabras propias, público y textos de referencia requieren IA.
- Los ejemplos están escritos en "vos": con "usted" pasan al texto general y "de tú" usa los de "vos".

## Con clave de IA

- El tope mensual es por **cantidad de pedidos** (100 en Constante, 200 en Imparable) y el costo que se registra es una **estimación por formato**: todavía no se miden los tokens reales.
- "Completar el mes" hace un pedido por publicación.

## Cuentas, suspensión y datos

- La suspensión la impone el servidor en la IA y el panel muestra la pantalla de pausa, pero **la base no bloquea la escritura de piezas** de una cuenta suspendida.
- "Eliminar mi cuenta" borra la cuenta, sus piezas, historial y memoria de la base, y la copia local. **No borra el usuario de ingreso (el email)**; eso lo hace el dueño desde Supabase.
- Cambio de plan y baja son un pedido por WhatsApp que el dueño aplica a mano; no hay cobro automático ni bloqueo al superar el cupo de piezas.
- El historial no registra quién hizo cada acción.
- "Ya la publiqué" lo marca la persona: la app no verifica que la pieza esté en la red.
- "Ayuda" abre WhatsApp con el número de ventas; no hay centro de ayuda propio.
- En la demo (sin sesión) los cambios se guardan en el navegador, no se comparten entre dispositivos y se pierden si se borran los datos del sitio.

## Cuentas de referencia

- El perfil admite hasta 10 cuentas de Instagram como referencia, pero **la app no lee lo que publican**: usa lo que la marca escribe de cada una (qué le gusta y, opcional, un texto pegado) como inspiración para la IA. Sin IA no se usan.
- La IA tiene la instrucción de no copiar ni parafrasear de cerca. Leer esas cuentas requeriría la API de Instagram de Meta (app aprobada, solo cuentas profesionales).

## Planificación y memoria

- "Completar el mes" genera lo que falta desde hoy hasta fin del mes que se mira; no corre solo.
- Las historias acompañan a la publicación más cercana; no se redactan desde cero. En semanas incompletas el cupo se prorratea.
- La memoria son las piezas guardadas (las de más de 3 meses quedan resumidas) y no hay forma de cargar publicaciones anteriores de Instagram.
- En modo ejemplo, "no repetir" cambia título y orden de puntos; con IA se pide otro ángulo. El parecido entre temas se mide por palabras en común.

## Publicación, reels e imágenes

- No se conecta con Instagram ni con otra red: se descarga y se sube a mano. El horario sugerido depende solo del formato y el día; no hay avisos por email o WhatsApp.
- La vista previa del reel es animada; el video descargado es más simple (fundido y acercamiento por escena), se graba en el navegador en tiempo real (hay que dejar la pestaña visible), sale en 720 × 1280, MP4 en Chrome y Safari actuales y WebM en otros (Instagram no lo acepta), sin audio.
- Las piezas son tipográficas: sin fotos ni ilustraciones, un diseño por formato con tres combinaciones de color.
- Un logo blanco no se ve sobre láminas claras; un título muy largo puede desbordar la plantilla (la IA se pide con límite de caracteres, pero no se recorta).
