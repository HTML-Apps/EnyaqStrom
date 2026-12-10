"""Enyaq mit Schnee/Eis (+ Weihnachten.webp aus Weihnachten-original.jpg) (Bilder von Gemini) → Bilder/Enyaq/hero/schnee1.webp (vorne, weißer Hintergrund) + schnee2.webp (hinten, schwarzer Hintergrund).
Auto per rembg freistellen (wie tools/epiq_bilder.py).
  Schnee1: Hintergrund weiß → vorhandener Schatten bleibt: außerhalb des Autos Deckkraft = Dunkelheit des Pixels, Farbe Schwarz.
  Schnee2: Hintergrund schwarz → Schatten ist im Original nicht vom Hintergrund zu trennen, daher weicher Bodenschatten wie bei den Epiq-Bildern.
Aufruf: python3 tools/enyaq_schnee.py   – gibt aspect/extra für HERO_SNOW (src/47) aus."""
import importlib.util, os
import numpy as np
from PIL import Image
from scipy import ndimage as nd
spec = importlib.util.spec_from_file_location('eb', os.path.join(os.path.dirname(__file__), 'epiq_bilder.py'))
src = open(spec.origin).read().split('\nfor n in ')[0]; eb = {}; exec(compile(src, spec.origin, 'exec'), eb)
D = 'Bilder/Enyaq/'
def save(o, n, ground=None):
    out = Image.fromarray(o.clip(0, 255).astype(np.uint8), 'RGBA'); ys, xs = np.where(o[:, :, 3] > 12)
    box = (max(0, xs.min() - 2), max(0, ys.min() - 2), xs.max() + 3, ys.max() + 3); out = out.crop(box)
    if ground is None:   # Unterkante des Autos = unterste Zeile mit voller Deckkraft
        ys2 = np.where((o[:, :, 3] > 250).any(axis=1))[0]; ground = ys2.max()
    extra = round(max(0, box[3] - 1 - ground) / out.height, 4)
    w = min(1100, out.width); out.resize((w, round(out.height * w / out.width)), Image.LANCZOS).save(f'{D}hero/' + ({'xmas': 'weihnachten', 'nye': 'silvester', 'rain': 'regen', 'adv': 'advent', 'fas': 'fasching', 'ost': 'ostern', 'hal': 'halloween', 'thu': 'gewitter', 'sto': 'sturm', 'fog': 'nebel', 'frz': 'raureif', 'hot': 'hitze', 'sun': 'sonne'}.get(n) or f'schnee{n}') + '.webp', 'WEBP', quality=88, method=6)
    print(({'xmas': 'weihnachten', 'nye': 'silvester', 'rain': 'regen', 'adv': 'advent', 'fas': 'fasching', 'ost': 'ostern', 'hal': 'halloween', 'thu': 'gewitter', 'sto': 'sturm', 'fog': 'nebel', 'frz': 'raureif', 'hot': 'hitze', 'sun': 'sonne'}.get(n) or 'schnee' + str(n)), out.size, 'aspect', round(out.width / out.height, 4), 'extra', extra)
def white_bg(src, outname, keep_color=False, smooth=False):
    im = Image.open(D + src).convert('RGBA'); o = np.array(im).astype(float)
    car = eb['rembg_alpha'](im) / 255
    car = np.maximum(car, nd.binary_fill_holes(car > 0.5).astype(float))   # Scheiben nicht durchsichtig
    lum = o[:, :, :3].mean(axis=2); lab, _ = nd.label(lum >= 247)   # reines Weiß, das mit dem Bildrand verbunden ist = Hintergrund (rembg nahm am Dach etwas mit)
    edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    bgw = nd.binary_dilation(np.isin(lab, list(edge)), iterations=1); car = np.where(bgw, 0, car)
    car_rows = np.where((car > 0.9).any(axis=1))[0]   # Unterkante des Autos (vor bunter Deko am Boden)
    dark = np.clip((1 - o[:, :, :3].mean(axis=2) / 255 - 0.03) / 0.97, 0, 1)
    sh = np.clip(dark * 1.15, 0, 1); sh = np.where(car > 0.5, 0, sh)
    if keep_color:   # bunte Deko neben dem Auto (Konfetti/Luftschlangen am Boden) farbig behalten statt als dunkler Schatten
        sat = o[:, :, :3].max(axis=2) - o[:, :, :3].min(axis=2); col = np.clip((sat - 25) / 50, 0, 1)
        sh = np.where(col > 0, sh * (1 - col), sh); car = np.maximum(car, col)
    a = np.maximum(car, sh * (1 - car))
    o[:, :, :3] = np.where((car > 0.02)[:, :, None], o[:, :, :3], 0)
    if smooth:   # Nebel am Boden: fleckige Löcher (halb in der rembg-Maske) im unteren Drittel mit weichgezeichneter Deckkraft schließen
        h0 = int(o.shape[0] * 0.62); ab = nd.gaussian_filter(a, 7); low = np.zeros_like(a, bool); low[h0:] = True
        a = np.where(low, np.maximum(a, ab * 0.95), a)
    o[:, :, 3] = a * 255
    save(o, outname, car_rows.max())
# 1: vorne, weißer Hintergrund – echten Schatten übernehmen
white_bg('Schnee1-original.jpg', 1)
# Weihnachten (20.–30.12., src/47): vorne mit Baum auf dem Dach, weißer Hintergrund
white_bg('Weihnachten-original.jpg', 'xmas')
# Silvester (31.12.–1.1., src/47): Wunderkerzen + Konfetti, weißer Hintergrund
white_bg('Silvester-original.jpg', 'nye')
# Regen (src/47, bei Regen-Vorhersage für heute): Regentropfen + nasser Boden, weißer Hintergrund
white_bg('Regen-original.jpg', 'rain')
# Advent (src/47, an den vier Adventssonntagen): Lichterkette + Adventskranz, weißer Hintergrund
white_bg('Advent-original.png', 'adv')
# Fasching (src/47, Weiberfastnacht bis Aschermittwoch): Luftschlangen, Konfetti, Pappnase
white_bg('Fasching-original.png', 'fas', keep_color=True)
# Ostern (src/47, Karfreitag bis Ostermontag): Osterhase, Eier, Korb
white_bg('Ostern-original.png', 'ost', keep_color=True)
# Halloween (src/47, 29.–31.10.): Kürbisse vor dem Auto, Spinnweben, Laub
white_bg('Halloween-original.png', 'hal', keep_color=True)
# Gewitter (src/47, Wetter): Blitz-Spiegelung auf der Haube, nasser Lack und Boden
white_bg('Gewitter-original.png', 'thu')
# Sturm (src/47, Wetter): Herbstlaub wirbelt ums Auto (Blätter neben dem Auto bleiben farbig)
white_bg('Sturm-original.png', 'sto', keep_color=True)
# Nebel (src/47, Wetter, seit v460 zweite Fassung mit Bodennebel): freigestellt, Löcher am Boden geglättet (smooth) – Nebel am Auto bleibt, Schwaden auf freiem Weiß fallen weg (hellgrau gefärbt ergab einen hellen Rand um den Schatten)
white_bg('Nebel-original.png', 'fog', smooth=True)
# Raureif (src/47, Wetter): gefrorene Scheiben, Raureif auf Lack, kein Schnee
white_bg('Raureif-original.png', 'frz')
# Hitze (src/47, Wetter): Sonnenschutz in der Frontscheibe, Hitzeflimmern
white_bg('Hitze-original.png', 'hot')
# Sonne (src/47, Wetter): klare Spiegelungen im Lack
white_bg('Sonne-original.png', 'sun')
# 2: hinten, schwarzer Hintergrund – freistellen + weicher Bodenschatten
im = Image.open(D + 'Schnee2-original.jpg').convert('RGBA'); o = np.array(im).astype(float)
a2 = eb['rembg_alpha'](im) / 255; o[:, :, 3] = np.maximum(a2, nd.binary_fill_holes(a2 > 0.5)) * 255
o, ground = eb['add_shadow'](o)
# Zusätzlich Schatten unter dem ganzen Auto (wie in der Front-Ansicht): Fläche zwischen Unterkante der Karosserie und der Linie
# durch die Aufstandspunkte der Räder (untere konvexe Hülle der Unterkante), weich gezeichnet und hinter das Auto gelegt.
al = o[:, :, 3] / 255; car = al > 0.5; H, W = car.shape; cols = np.where(car.any(axis=0))[0]
yb = np.full(W, -1); 
for x in cols: yb[x] = np.where(car[:, x])[0].max()
pts = [(x, yb[x]) for x in cols]; hull = []
for p_ in pts:   # untere Hülle von unten gesehen = obere Hülle in Bildkoordinaten (größtes y)
    while len(hull) >= 2 and (hull[-1][0] - hull[-2][0]) * (p_[1] - hull[-2][1]) - (hull[-1][1] - hull[-2][1]) * (p_[0] - hull[-2][0]) <= 0: hull.pop()
    hull.append(p_)
hx = np.array([h[0] for h in hull]); hy = np.array([h[1] for h in hull]); line = np.interp(np.arange(W), hx, hy)
yy = np.arange(H)[:, None]; m = np.zeros((H, W)); ok = np.zeros(W, bool); ok[cols] = True
m[:, ok] = ((yy >= yb[ok] - H * 0.01) & (yy <= line[ok] + H * 0.006)).astype(float)
under = nd.gaussian_filter(m, sigma=(H * 0.012, W * 0.012)) * 1.25
sh = np.clip(under, 0, 0.88); prev = al.copy()
a_new = np.maximum(prev, sh * (1 - car)); o[:, :, :3] = np.where((prev > 0.02)[:, :, None], o[:, :, :3] * (prev / np.maximum(a_new, 1e-6))[:, :, None], 0)
o[:, :, 3] = a_new * 255
save(o, 2, ground)
