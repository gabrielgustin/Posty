window.__aud = () => {
  const SEL = 'a,button,[role=button],label,select,input[type=submit],[class*="rounded"][class*="border"],[class*="rounded"][class*="bg-"]';
  const out = [], seen = new Set();
  const vis = el => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
  const desc = el => (el.tagName.toLowerCase() + (el.getAttribute('aria-label') ? '[' + el.getAttribute('aria-label') + ']' : '') + ':' + (el.innerText || el.value || '').trim().replace(/\s+/g, ' ').slice(0, 30));
  const textRects = el => { const rs = []; const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { if (!n.nodeValue.trim()) continue; let q = n.parentElement, tr = false; while (q && q !== el.parentElement) { const c = getComputedStyle(q); if ((c.overflowX !== 'visible' && c.textOverflow === 'ellipsis') || (q.matches && q.matches('.sin-barra,[class*="overflow-x-"]'))) { tr = true; break; } q = q.parentElement; } if (tr) continue; const g = document.createRange(); g.selectNodeContents(n); for (const r of g.getClientRects()) if (r.width > 0 && r.height >= 9) rs.push(r); } return rs; };
  const add = (el, why) => { const k = desc(el) + why; if (seen.has(k)) return; seen.add(k); out.push(why + ' ' + desc(el)); };
  const cand = new Set(document.querySelectorAll(SEL));
  document.querySelectorAll('[class*="flex"]').forEach(g => { if (g.querySelectorAll(':scope > button,:scope > a').length >= 2) g.querySelectorAll(':scope > *').forEach(c => cand.add(c)); });
  cand.forEach(el => {
    if (!vis(el) || el.closest('[style*="transform"],[style*="1080"],[class*="container-type"]')) return;
    const cs = getComputedStyle(el);
    const b = el.getBoundingClientRect();
    const pl = b.left + parseFloat(cs.borderLeftWidth), pr = b.right - parseFloat(cs.borderRightWidth);
    const scroller = el.matches('.sin-barra,[class*="overflow-x-"]');
    if (el.tagName !== 'SELECT' && !scroller && el.scrollWidth > el.clientWidth + 1 && [...el.querySelectorAll('*')].some(c => vis(c) && getComputedStyle(c).position !== 'absolute' && !c.closest('.sin-barra,[class*="overflow-x-auto"]') && c.getBoundingClientRect().right > pr + 1)) add(el, 'SCROLLW');
    if (el.tagName !== 'SELECT' && el.tagName !== 'INPUT' && !scroller && cs.overflowX !== 'hidden') for (const r of textRects(el)) { if (r.left < pl - 1 || r.right > pr + 1) { add(el, 'FUERA'); break; } }
    if (cs.overflowX === 'hidden' && cs.textOverflow !== 'ellipsis' && el.scrollWidth > el.clientWidth + 1 && textRects(el).some(r => r.right > pr + 1)) add(el, 'CORTADO');
    if ((b.right > innerWidth + 1 || b.left < -1) && (cs.position === 'fixed' || el.closest('[class*=fixed]'))) add(el, 'PANTALLA');
  });
  document.querySelectorAll('body *').forEach(p => {
    if (!vis(p) || p.closest('[style*="transform"],[style*="1080"],[class*="container-type"]') || !/flex|grid/.test(getComputedStyle(p).display) || /column/.test(getComputedStyle(p).flexDirection) || p.querySelector('[class*="container-type"]') || p.children.length < 2 || p.children.length > 12) return;
    const kids = [...p.children].filter(c => vis(c) && (c.innerText || '').trim() && !['absolute', 'fixed', 'sticky'].includes(getComputedStyle(c).position));
    for (let i = 0; i < kids.length; i++) for (let j = i + 1; j < kids.length; j++) {
      const a = textRects(kids[i]), c = textRects(kids[j]);
      const hit = a.flatMap(x => c.filter(y => Math.min(x.right, y.right) - Math.max(x.left, y.left) > 2 && Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 0.5 * Math.min(x.height, y.height)).map(y => [x, y]));
      if (hit.length) add(kids[j], 'SOLAPA<' + desc(kids[i]).slice(0, 20) + '>' + JSON.stringify(hit[0].map(r => [r.left, r.top, r.right, r.bottom].map(Math.round))));
    }
  });
  document.querySelectorAll('body *').forEach(e => {
    if (e.children.length || !vis(e) || e.closest('[style*="transform"],[style*="1080"],[class*="container-type"],svg')) return;
    const t = (e.innerText || '').trim(); if (t.length < 8) return;
    const ys = new Set(textRects(e).map(r => Math.round(r.top / 4))); if (ys.size >= t.length / 2.5) add(e, 'ANGOSTO');
  });
  const hs = document.documentElement.scrollWidth > innerWidth + 1;
  return JSON.stringify({ w: innerWidth, fs: getComputedStyle(document.documentElement).fontSize, scrollH: hs, n: out.length + (hs ? 1 : 0), casos: out.slice(0, 15) });
};
window.R = ['/','/alta','/ingresar','/ingresar/recuperar','/terminos','/privacidad','/cambel/perfil','/cambel/calendario','/cambel/aprobacion','/cambel/entrega','/cambel/historial','/cambel/generador'];
window.__run = async (routes, widths, fonts, pre) => {
  const res = {}; let tot = {};
  for (const w of widths) for (const f of fonts) {
    const ifr = document.createElement('iframe'); ifr.style.cssText = `position:fixed;left:0;top:0;width:${w}px;height:740px;border:0;background:#fff;z-index:99999`; document.body.appendChild(ifr);
    for (const r of routes) {
      await new Promise(ok => { ifr.onload = ok; ifr.src = r; });
      await new Promise(ok => setTimeout(ok, 900));
      ifr.contentDocument.documentElement.style.fontSize = f ? f + 'px' : '';
      if (pre) await pre(ifr, r);
      await new Promise(ok => setTimeout(ok, 200));
      const o = JSON.parse(ifr.contentWindow.eval('(' + window.__aud.toString() + ')()'));
      const key = `${w}/${f || 16}`; tot[key] = (tot[key] || 0) + o.n;
      if (o.n) res[key + ' ' + r] = [o.n, o.scrollH ? 'SCROLLH' : '', ...o.casos.slice(0, 5)];
    }
    ifr.remove();
  }
  return JSON.stringify({ tot, res });
};
'ok'
window.__clic = (d, txt, sel = 'button,a,[role=button],summary') => { const b = [...d.querySelectorAll(sel)].filter(e => e.getBoundingClientRect().width > 0).find(e => (e.innerText || e.getAttribute('aria-label') || '').trim().startsWith(txt)); if (b) b.click(); return !!b; };
window.__espera = ms => new Promise(o => setTimeout(o, ms));
