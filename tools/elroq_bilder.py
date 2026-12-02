"""Elroq-Bilder aufbereiten → Bilder/Elroq/ElroqN.webp + Bilder/Elroq/hero/N.webp (gleiche Verfahren wie tools/epiq_bilder.py).
Originale: Bilder/Elroq/ElroqN-original.*  ·  Aufruf im Projektordner: python3 tools/elroq_bilder.py [Nummern]"""
import sys
src = open('tools/epiq_bilder.py').read().split('for n in [int(x)')[0].replace("'Bilder/Epiq/'", "'Bilder/Elroq/'").replace('Epiq{n}', 'Elroq{n}')
exec(src)
JOBS = {1: 'rembg+shadow'}
for n in [int(x) for x in sys.argv[1:]] or sorted(JOBS):
    process(n, JOBS[n])
