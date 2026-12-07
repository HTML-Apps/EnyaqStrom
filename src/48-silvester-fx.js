/* =====================================================================
   Silvester-Animation (Variante B) über dem scharfen Silvesterbild im Start-Karussell (src/47, Zeitraum einstellbar):
   Die Wunderkerzen funkeln (Glanz pulsiert, Funken sprühen nach außen) und Konfetti fällt über das Bild.
   Alles reines CSS in einer Ebene `.nye-fx` innerhalb der Karussell-Folie → blendet mit dem Bild ein/aus.
   Positionen der Wunderkerzen = Anteile am Bild (aus silvester.webp gemessen), Bildrechteck nachgerechnet wie object-contain + object-bottom.
   Ohne Bewegung bei prefers-reduced-motion; pausiert, wenn die Folie nicht sichtbar ist.
   ===================================================================== */
const NYE_SPARK = [[0.352, 0.074, 0.9], [0.257, 0.198, 1.1], [0.661, 0.216, 1.15], [0.551, 0.328, 1], [0.412, 0.424, 1], [0.39, 0.494, 0.95], [0.077, 0.584, 1.3], [0.47, 0.587, 1.05], [0.32, 0.608, 1.25]];
const NYE_CONF = ['#facc15', '#fbbf24', '#f472b6', '#38bdf8', '#a78bfa', '#ffffff', '#34d399', '#fb923c'];
function nyeCss() {
  if ($('nye-css')) return; const st = document.createElement('style'); st.id = 'nye-css';
  st.textContent = `.nye-fx{position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:2}
.nye-fx.paused *{animation-play-state:paused!important}
.nye-sp{position:absolute;width:0;height:0}
.nye-glow{position:absolute;left:-20px;top:-20px;width:40px;height:40px;border-radius:50%;background:radial-gradient(circle,#fffbe6 0,#fde68a 14%,rgba(251,191,36,.4) 34%,rgba(251,146,60,0) 68%);mix-blend-mode:screen;animation:nyeGlow .23s ease-in-out infinite alternate}
.nye-k{position:absolute;left:-1px;top:-1px;width:2.5px;height:2.5px;border-radius:2px;background:#fff7cc;box-shadow:0 0 4px 1px #fbbf24;opacity:0;animation:nyeK var(--d) linear infinite;animation-delay:var(--w)}
.nye-c{position:absolute;top:-6%;width:var(--s);height:calc(var(--s)*.45);background:var(--c);border-radius:1px;opacity:.95;animation:nyeFall var(--d) linear infinite;animation-delay:var(--w)}
.nye-c.r{height:var(--s);border-radius:50%}
@keyframes nyeGlow{from{transform:scale(var(--g0,.75));opacity:.7}to{transform:scale(var(--g1,1.15));opacity:1}}
@keyframes nyeK{0%{transform:translate(0,0) scale(1);opacity:1}70%{opacity:.9}100%{transform:translate(var(--x),var(--y)) scale(.3);opacity:0}}
@keyframes nyeFall{0%{transform:translate(0,0) rotate(0) rotateY(0)}100%{transform:translate(var(--dx),112cqh) rotate(var(--r)) rotateY(720deg)}}
@media (prefers-reduced-motion: reduce){.nye-fx *{animation:none!important}.nye-k,.nye-c{display:none}}`;
  document.head.appendChild(st);
}
function nyeFx(slide) {
  const img = slide.querySelector('img'); if (!img || slide.querySelector('.nye-fx')) return;
  nyeCss(); const fx = document.createElement('div'); fx.className = 'nye-fx'; fx.style.containerType = 'size'; fx.setAttribute('aria-hidden', 'true');
  const rnd = (a, b) => a + Math.random() * (b - a);
  fx.innerHTML = NYE_SPARK.map(([, , k], i) => `<div class="nye-sp" data-i="${i}"><div class="nye-glow" style="--g0:${(0.6 * k).toFixed(2)};--g1:${(1.15 * k).toFixed(2)};animation-duration:${rnd(0.16, 0.3).toFixed(2)}s"></div>`
      + Array.from({ length: 18 }, () => { const a = rnd(0, Math.PI * 2), r = rnd(14, 40) * k; return `<i class="nye-k" style="--x:${(Math.cos(a) * r).toFixed(1)}px;--y:${(Math.sin(a) * r + rnd(2, 10)).toFixed(1)}px;--d:${rnd(0.45, 0.9).toFixed(2)}s;--w:-${rnd(0, 0.9).toFixed(2)}s"></i>`; }).join('') + '</div>').join('')
    + Array.from({ length: 34 }, () => `<i class="nye-c${Math.random() < 0.3 ? ' r' : ''}" style="left:${rnd(0, 100).toFixed(1)}%;--s:${rnd(5, 9).toFixed(1)}px;--c:${NYE_CONF[Math.floor(Math.random() * NYE_CONF.length)]};--d:${rnd(3.2, 6.5).toFixed(2)}s;--w:-${rnd(0, 6.5).toFixed(2)}s;--dx:${rnd(-40, 40).toFixed(0)}px;--r:${rnd(-540, 540).toFixed(0)}deg"></i>`).join('');
  slide.appendChild(fx);
  /* Wunderkerzen auf das tatsächlich gezeichnete Bild legen (object-contain, unten bündig, inkl. Verschiebung durch align) */
  const place = () => { const sr = slide.getBoundingClientRect(), r = img.getBoundingClientRect(), nw = img.naturalWidth, nh = img.naturalHeight; if (!nw || !r.width) return;
    const s = Math.min(r.width / nw, r.height / nh), dw = nw * s, dh = nh * s, x0 = r.left - sr.left + (r.width - dw) / 2, y0 = r.top - sr.top + r.height - dh;
    fx.querySelectorAll('.nye-sp').forEach(el => { const [px, py] = NYE_SPARK[+el.dataset.i]; el.style.left = (x0 + px * dw).toFixed(1) + 'px'; el.style.top = (y0 + py * dh).toFixed(1) + 'px'; el.style.transform = 'scale(' + Math.max(0.6, dw / 520).toFixed(2) + ')'; }); };
  if (img.complete) place(); else img.addEventListener('load', place, { once: true });
  window.addEventListener('resize', () => setTimeout(place, 60)); setTimeout(place, 300); setTimeout(place, 1200);
  /* nur laufen lassen, solange die Folie sichtbar ist */
  const vis = () => fx.classList.toggle('paused', slide.style.opacity === '0' || document.hidden);
  new MutationObserver(vis).observe(slide, { attributes: true, attributeFilter: ['style'] }); document.addEventListener('visibilitychange', vis); vis();
}
/* nach dem Aufbau des Karussells die Folie mit dem Silvesterbild suchen */
function nyeFxInit(tries = 0) {
  const s = [...document.querySelectorAll('#car-scroll .car-slide')].find(x => (x.querySelector('img') || {}).src?.includes('/hero/silvester.webp'));
  if (s) nyeFx(s); else if (tries < 20) setTimeout(() => nyeFxInit(tries + 1), 250);
}
setTimeout(() => { if (window.heroTheme === 'nye' || nyeNow()) nyeFxInit(); }, 300);   /* Silvester-Thema aktiv (src/47) */
