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
  showView('dashboard'); wrOpen(p);
  if (p.early) { const s = wrSeen(); if (!s.includes(p.id)) { s.push(p.id); save(KEY_WRAP, s); } }
}
if (window.yrPending) { const y = window.yrPending; window.yrPending = null; setTimeout(() => { try { yrOpen(y); } catch (e) { } }, 500); }
