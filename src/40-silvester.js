/* =====================================================================
   Silvester: Push „Dein Enyaq-Jahr“ (api/ice-push.js, 31.12. ~18 Uhr, Gerät-Merker yr) öffnet /?go=jahr&y=JJJJ →
   Rückblick (Wrapped) für das Kalenderjahr (ab Kauf, bis jetzt). Ist der Jahres-Zeitraum schon regulär verfügbar (ab 1.1.),
   wird genau der genommen; sonst eine Vorab-Fassung mit derselben id, die als gesehen markiert wird – die Karte auf Start
   erscheint am 1.1. dann nicht noch einmal.
   ===================================================================== */
function yrPeriod(y) {
  const id = 't' + wxIso(new Date(y + 1, 0, 1)), { list } = wrPeriods(), off = list.find(p => p.id === id);
  if (off) return off;
  const [py, pm, pd] = purchaseDay().split('-').map(Number), P = new Date(py, pm - 1, pd).getTime();
  const t0 = Math.max(new Date(y, 0, 1).getTime(), P), t1 = Math.min(Date.now(), new Date(y + 1, 0, 1).getTime() - 1);
  if (!(t1 > t0)) return null;
  const p = { kind: 't', id, t0, t1, early: true, label: wrDY(t0) + ' – ' + (t1 >= Date.now() - 6e4 ? 'heute' : wrDY(t1)), prev: list.find(x => x.kind === 't' && x.t1 < t0) || null };
  p.st = wrStats(p); return p.st.n >= 1 && p.st.km > 0 ? p : null;
}
function yrOpen(y) {
  const p = yrPeriod(y);
  if (!p) { appNote('Für ' + y + ' gibt es noch keinen Rückblick – es fehlen Ladungen mit km-Stand.'); return; }
  showView('dashboard'); wrOpen({ ...p, yr: y });
  if (p.early) { const s = wrSeen(); if (!s.includes(p.id)) { s.push(p.id); save(KEY_WRAP, s); } }
}
if (window.yrPending) { const y = window.yrPending; window.yrPending = null; setTimeout(() => { try { yrOpen(y); } catch (e) { } }, 500); }

/* Intro-Seite (Variante A „Feuerwerk“): nur wenn der Rückblick über den Silvester-Link geöffnet wird (p.yr). Feuerwerk als SVG fest über
   die ganze Fläche (hinter Kopf/Knöpfen), Bursts blühen nacheinander auf; große goldene Jahreszahl. */
function yrBurst(cx, cy, r, c, n, w, d) {
  let s = `<g class="yr-b" style="transform-origin:${cx}px ${cy}px;animation-delay:${d}s">`;
  for (let k = 0; k < n; k++) { const a = 2 * Math.PI * k / n, x1 = cx + Math.cos(a) * r * .35, y1 = cy + Math.sin(a) * r * .35, x2 = cx + Math.cos(a) * r, y2 = cy + Math.sin(a) * r;
    s += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/><circle cx="${(cx + Math.cos(a) * r * 1.12).toFixed(1)}" cy="${(cy + Math.sin(a) * r * 1.12).toFixed(1)}" r="${(w * .7).toFixed(1)}" fill="${c}"/>`; }
  return s + '</g>';
}
function yrIntro(y, n) {
  let stars = ''; for (let i = 0; i < 46; i++) { const h = (i * 2654435761) >>> 0; stars += `<circle cx="${h % 340}" cy="${(h >>> 9) % 470}" r="${[.6, .8, 1.1][i % 3]}" fill="#fff" opacity="${[.3, .5, .8][(h >>> 5) % 3]}"/>`; }
  const fw = yrBurst(80, 110, 46, '#fbbf24', 16, 2.4, 0) + yrBurst(250, 80, 34, '#f472b6', 12, 2, .7) + yrBurst(265, 215, 26, '#34d399', 10, 1.8, 1.3) + yrBurst(70, 250, 20, '#38bdf8', 10, 1.6, 1.9);
  return { bg: 'linear-gradient(180deg,#0b1026,#1e1b4b 60%,#3b0764)', ac: '#fbbf24', intro: true, body:
    '<style>@keyframes yrB{0%{transform:scale(.2);opacity:0}25%{opacity:1}70%{transform:scale(1);opacity:1}100%{transform:scale(1.08);opacity:.15}}.yr-b{animation:yrB 2.6s ease-out infinite;opacity:0}@media (prefers-reduced-motion:reduce){.yr-b{animation:none;opacity:1}}</style>' +
    '<svg aria-hidden="true" style="position:fixed;inset:0;width:100%;height:60%;max-height:520px;z-index:0;pointer-events:none" viewBox="0 0 340 300" preserveAspectRatio="xMidYMin meet">' + stars + fw + '</svg>' +
    '<div style="position:relative;text-align:center;margin-top:34vh"><div style="font-size:14px;letter-spacing:.3em;color:#fde68a;font-weight:700">DEIN ENYAQ-JAHR</div>' +
    '<div style="' + WR_F + ';font-size:min(30vw,150px);font-weight:700;line-height:.95;white-space:nowrap;background:linear-gradient(180deg,#fff,#fbbf24);-webkit-background-clip:text;background-clip:text;color:transparent">' + y + '</div>' +
    '<div style="font-size:15px;color:#e9d5ff;margin-top:6px">' + n + ' Kapitel · tippe, um loszulegen</div></div>' };
}
{ const wp = wrPages; wrPages = function (p) { const pages = wp.apply(this, arguments); if (p && p.yr) { try { pages.unshift(yrIntro(p.yr, pages.length)); } catch (e) { } } return pages; }; }
