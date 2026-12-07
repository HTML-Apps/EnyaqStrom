/* =====================================================================
   Winter-Bilder im Start-Karussell (nur Enyaq): Ist für heute amtlich (DWD) Glätte/Glatteis, Frost oder Schnee gemeldet,
   ersetzen die Gemini-Bilder mit Schnee/Eis (Bilder/Enyaq/hero/schnee1|2.webp, aufbereitet mit tools/enyaq_schnee.py) die Bilder 1 und 2
   und stehen vorne. Grundlage = zwischengespeicherte Warnungen `enyaq.dwd` (src/41) beim Aufbau des Karussells; neue Warnungen wirken ab dem nächsten Öffnen.
   Am 31.12. und 1.1. steht das Silvesterbild (silvester.webp) vorne, vom 20. bis 30.12. steht zusätzlich das Weihnachtsbild (weihnachten.webp) ganz vorne – unabhängig vom Wetter.
   Gleiche Prüfung steht im Früh-Skript in index.html (erstes Startbild ohne Flackern).
   ===================================================================== */
const HERO_SNOW = { 1: { name: 's1', src: '/Bilder/Enyaq/hero/schnee1.webp', aspect: 1.7176, extra: 0.0445, noHd: true }, 2: { name: 's2', src: '/Bilder/Enyaq/hero/schnee2.webp', aspect: 1.7494, extra: 0.0461, noHd: true } };
const HERO_XMAS = { name: 'xmas', src: '/Bilder/Enyaq/hero/weihnachten.webp', aspect: 1.4706, extra: 0.0435, noHd: true };
const xmasNow = (d = new Date()) => d.getMonth() === 11 && d.getDate() >= 20 && d.getDate() <= 30;   // 20.–30.12.: Enyaq mit Weihnachtsbaum ganz vorne
const HERO_NYE = { name: 'nye', src: '/Bilder/Enyaq/hero/silvester.webp', aspect: 1.7176, extra: 0.0444, noHd: true };
const nyeNow = (d = new Date()) => (d.getMonth() === 11 && d.getDate() === 31) || (d.getMonth() === 0 && d.getDate() === 1);   // 31.12.–1.1.: Wunderkerzen + Konfetti ganz vorne
function snowNow() {
  const c = (typeof dwdData !== 'undefined' && dwdData) || load('enyaq.dwd', null), now = new Date(), end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return ((c && c.alerts) || []).some(a => /GLÄTTE|GLATTEIS|FROST|SCHNEE/i.test(a.ev || '') && (!a.on || new Date(a.on) < end) && (!a.off || new Date(a.off) > now));
}
/* aus initCarousel (src/05) nach der eigenen Reihenfolge aufgerufen: Bilder 1 + 2 durch die Winter-Fassungen ersetzen und nach vorne holen */
function snowApply(imgs) {
  if (CAR_HERO[carProf().key]) return;
  const out = [];
  if (snowNow())
  [1, 2].forEach(n => { const i = imgs.findIndex(m => m.name === n); if (i >= 0) imgs.splice(i, 1); out.push({ ...HERO_SNOW[n] }); });
  if (out.length) window.heroSnow = true;
  if (xmasNow()) out.unshift({ ...HERO_XMAS });
  if (nyeNow()) out.unshift({ ...HERO_NYE });
  imgs.unshift(...out);
}
