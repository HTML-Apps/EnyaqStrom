/* =====================================================================
   Winter-Bilder im Start-Karussell (nur Enyaq): Ist für heute amtlich (DWD) Glätte/Glatteis, Frost oder Schnee gemeldet,
   ersetzen die Gemini-Bilder mit Schnee/Eis (Bilder/Enyaq/hero/schnee1|2.webp, aufbereitet mit tools/enyaq_schnee.py) die Bilder 1 und 2
   und stehen vorne. Grundlage = zwischengespeicherte Warnungen `enyaq.dwd` (src/41) beim Aufbau des Karussells; neue Warnungen wirken ab dem nächsten Öffnen.
   Gleiche Prüfung steht im Früh-Skript in index.html (erstes Startbild ohne Flackern).
   ===================================================================== */
const HERO_SNOW = { 1: { name: 's1', src: '/Bilder/Enyaq/hero/schnee1.webp', aspect: 1.7176, extra: 0.0445, noHd: true }, 2: { name: 's2', src: '/Bilder/Enyaq/hero/schnee2.webp', aspect: 1.7494, extra: 0.0461, noHd: true } };
function snowNow() {
  const c = (typeof dwdData !== 'undefined' && dwdData) || load('enyaq.dwd', null), now = new Date(), end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return ((c && c.alerts) || []).some(a => /GLÄTTE|GLATTEIS|FROST|SCHNEE/i.test(a.ev || '') && (!a.on || new Date(a.on) < end) && (!a.off || new Date(a.off) > now));
}
/* aus initCarousel (src/05) nach der eigenen Reihenfolge aufgerufen: Bilder 1 + 2 durch die Winter-Fassungen ersetzen und nach vorne holen */
function snowApply(imgs) {
  if (CAR_HERO[carProf().key] || !snowNow()) return;
  const out = [];
  [1, 2].forEach(n => { const i = imgs.findIndex(m => m.name === n); if (i >= 0) imgs.splice(i, 1); out.push({ ...HERO_SNOW[n] }); });
  imgs.unshift(...out); window.heroSnow = true;
}
