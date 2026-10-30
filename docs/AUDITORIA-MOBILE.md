# Auditoría de texto fuera de su caja (celular angosto)

Regla: si un texto no entra en su recuadro **se reubica** (flex-wrap, apilar, ancho completo, salto de línea del texto); nunca se deja salir ni se baja de 12 px.

## Medidas a probar
- Ancho 320, 340, 360 y 390 px (alto 740) con `resize_window`.
- Texto del sistema agrandado: ejecutar antes `document.documentElement.style.fontSize='20px'` y luego `'24px'` (la app usa rem); volver a `''`.
- Rutas: `/`, `/alta`, `/ingresar`, `/ingresar/recuperar`, `/terminos`, `/privacidad`, `/cambel/perfil`, calendario, aprobacion (con el asistente del Corrector, `?pieza=…&corregir=1`), entrega, historial; `generador` solo redirige.
- Ventanas: Completar el mes (3 pasos), panel de pieza, Editar diseño, "Pedir cambios" de Aprobación, selector de la propuesta de historias.

## Umbrales
- Caso = `scrollWidth > clientWidth + 1` en un control, o texto que sobresale más de 1 px del padding-box, o dos textos hermanos que se superponen más de 2 px, o texto de una barra fija cortado por el borde de pantalla.
- Objetivo: **0 casos** en todas las medidas. Letra mínima 12 px.
- También revisar `document.documentElement.scrollWidth <= innerWidth` (sin scroll horizontal de página).

## Snippet (pegar en javascript_tool; devuelve JSON corto)
```js
(() => {
  const SEL = 'a,button,[role=button],label,select,input[type=submit],[class*="rounded"][class*="border"],[class*="rounded"][class*="bg-"]';
  const out = [], seen = new Set();
  const vis = el => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
  const desc = el => (el.tagName.toLowerCase() + (el.getAttribute('aria-label') ? '[' + el.getAttribute('aria-label') + ']' : '') + ':' + (el.innerText || el.value || '').trim().replace(/\s+/g, ' ').slice(0, 30));
  const textRects = el => { const rs = []; const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { if (!n.nodeValue.trim()) continue; const g = document.createRange(); g.selectNodeContents(n); for (const r of g.getClientRects()) if (r.width > 0) rs.push(r); } return rs; };
  const add = (el, why) => { const k = desc(el) + why; if (seen.has(k)) return; seen.add(k); out.push(why + ' ' + desc(el)); };
  const cand = new Set(document.querySelectorAll(SEL));
  document.querySelectorAll('[class*="flex"]').forEach(g => { if (g.querySelectorAll(':scope > button,:scope > a').length >= 2) g.querySelectorAll(':scope > *').forEach(c => cand.add(c)); });
  cand.forEach(el => {
    if (!vis(el)) return;
    const cs = getComputedStyle(el);
    if (['hidden', 'clip', 'auto', 'scroll'].includes(cs.overflowX) && el.scrollWidth > el.clientWidth + 1 && el.tagName !== 'SELECT' && cs.textOverflow !== 'ellipsis' && !(cs.overflowX === 'auto' || cs.overflowX === 'scroll')) add(el, 'SCROLLW');
    else if (cs.overflowX === 'visible' && el.scrollWidth > el.clientWidth + 1) add(el, 'SCROLLW');
    const b = el.getBoundingClientRect();
    const pl = b.left + parseFloat(cs.borderLeftWidth), pr = b.right - parseFloat(cs.borderRightWidth);
    if (el.tagName !== 'SELECT' && el.tagName !== 'INPUT') for (const r of textRects(el)) { if (r.left < pl - 1 || r.right > pr + 1) { add(el, 'FUERA'); break; } }
    if (b.right > innerWidth + 1 || b.left < -1) { if (cs.position === 'fixed' || el.closest('[class*=fixed]')) add(el, 'PANTALLA'); }
  });
  // superposición entre hermanos con texto
  document.querySelectorAll('body *').forEach(p => {
    if (!vis(p) || p.children.length < 2 || p.children.length > 12) return;
    const kids = [...p.children].filter(c => vis(c) && (c.innerText || '').trim() && getComputedStyle(c).position !== 'absolute');
    for (let i = 0; i < kids.length; i++) for (let j = i + 1; j < kids.length; j++) {
      const a = textRects(kids[i]), c = textRects(kids[j]);
      if (a.some(x => c.some(y => Math.min(x.right, y.right) - Math.max(x.left, y.left) > 2 && Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 2))) add(kids[j], 'SOLAPA');
    }
  });
  const hs = document.documentElement.scrollWidth > innerWidth + 1;
  return JSON.stringify({ w: innerWidth, fs: getComputedStyle(document.documentElement).fontSize, scrollH: hs, n: out.length + (hs ? 1 : 0), casos: out.slice(0, 15) });
})()
```

## Cómo repetirla
1. `resize_window` a cada ancho (x 740), recargar la ruta, pegar el snippet. 2. Repetir con `document.documentElement.style.fontSize='20px'` y `'24px'`. 3. Abrir cada ventana y volver a pegarlo. 4. Corregir reubicando y repetir hasta 0.
