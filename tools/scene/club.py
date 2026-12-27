# The club's walls and floor: real brick and boards (Poly Haven, CC0), made small.   python club.py club.json
import urllib.request, json, io, sys, base64
from PIL import Image
g = lambda u: urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'curl/8'})).read(); out = {'hi': {}, 'lo': {}}
for name, a in (('brick', 'brick_wall_001'), ('wood', 'dark_wooden_planks')):
    f = json.loads(g('https://api.polyhaven.com/files/' + a))
    for k, m, q in (('d', 'Diffuse', 78), ('n', 'nor_gl', 82)):
        im = Image.open(io.BytesIO(g(f[m]['1k']['jpg']['url']))).convert('RGB')
        for s, n in (('hi', 1024), ('lo', 512)): b = io.BytesIO(); im.resize((n, n), Image.LANCZOS).save(b, 'WEBP', quality=q, method=6); out[s][name + '_' + k] = base64.b64encode(b.getvalue()).decode()
json.dump(out, open(sys.argv[1], 'w')); print({s: sum(len(v) for v in d.values()) * 3 // 4096 for s, d in out.items()}, 'KB')
