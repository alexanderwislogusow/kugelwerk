"""Packt die gezeichneten Bilder in src/pics.json:
python3 tools/pack-pictures.py <Ordner Teile> <Ordner Steine>"""
import base64
import glob
import io
import json
import os
import sys

from PIL import Image

out = {}
for folder, prefix in ((sys.argv[1], ''), (sys.argv[2], 'Stein:')):
    for path in sorted(glob.glob(folder + '/*.png')):
        im = Image.open(path).convert('RGBA')
        box = im.getchannel('A').point(lambda a: 255 if a > 90 else 0).getbbox()
        # Gleicher Rand um jedes Teil, damit auch schmale groß im Bild sind.
        im = im.crop((max(0, box[0] - 6), max(0, box[1] - 6), min(im.width, box[2] + 6), min(im.height, box[3] + 6)))
        im.thumbnail((250, 210), Image.LANCZOS)
        buf = io.BytesIO()
        im.save(buf, 'WEBP', quality=80, method=6)
        out[prefix + os.path.basename(path)[:-4]] = 'data:image/webp;base64,' + base64.b64encode(buf.getvalue()).decode()
json.dump(out, open('src/pics.json', 'w'), separators=(',', ':'))
print(len(out), 'Bilder,', round(os.path.getsize('src/pics.json') / 1024), 'KB')
