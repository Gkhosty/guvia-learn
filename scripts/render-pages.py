"""Rend les pages des livrets A2/B1 en images WebP dans public/livrets/<doc>/<page>.webp.

Usage : python3 -I scripts/render-pages.py <dossier des PDF Livret_autonomie_FLE_<NIVEAU>_Module<N>.pdf>
Nécessite poppler-utils et Pillow. À relancer si un livret change.
"""
import subprocess, sys, tempfile
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = Path(sys.argv[1])

for level in ('A2', 'B1'):
    for module in range(1, 5):
        pdfs = list(SRC.glob(f'*Livret_autonomie_FLE_{level}_Module{module}.pdf'))
        if len(pdfs) != 1:
            sys.exit(f'PDF introuvable ou en double : {level} module {module}')
        out = ROOT / 'public' / 'livrets' / f'{level.lower()}-m{module}'
        out.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory() as tmp:
            subprocess.run(['pdftoppm', '-png', '-scale-to-x', '1100', '-scale-to-y', '-1', str(pdfs[0]), f'{tmp}/p'], check=True)
            for png in sorted(Path(tmp).glob('p-*.png')):
                Image.open(png).convert('RGB').save(out / f'{int(png.stem.split("-")[1])}.webp', quality=72, method=4)
