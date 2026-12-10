import json, sys, base64
from PIL import Image, ImageDraw
topo = json.load(open(sys.argv[1]))
sx, sy = topo['transform']['scale']; tx, ty = topo['transform']['translate']
arcs = []
for arc in topo['arcs']:
    x = y = 0; pts = []
    for dx, dy in arc:
        x += dx; y += dy; pts.append((x*sx+tx, y*sy+ty))
    arcs.append(pts)
def ring(ids):
    out = []
    for i in ids:
        a = arcs[i] if i >= 0 else arcs[~i][::-1]
        out.extend(a if not out else a[1:])
    return out
SC = 8; W, H = 720, 360
img = Image.new('L', (W*SC, H*SC), 0); dr = ImageDraw.Draw(img)
def px(p): return ((p[0]+180)/360*W*SC, (90-p[1])/180*H*SC)
for geom in topo['objects']['land']['geometries']:
    polys = geom['arcs'] if geom['type'] == 'MultiPolygon' else [geom['arcs']]
    for poly in polys:
        for k, r in enumerate(poly):
            pts = ring(r); un = [pts[0]]
            for p in pts[1:]:
                x = p[0]
                while x - un[-1][0] > 180: x -= 360
                while x - un[-1][0] < -180: x += 360
                un.append((x, p[1]))
            for off in (-360, 0, 360):
                dr.polygon([px((p[0]+off, p[1])) for p in un], fill=255 if k == 0 else 0)
small = img.resize((W, H), Image.BOX)
bits = bytearray((W*H+7)//8)
n = 0
for j in range(H):
    for i in range(W):
        if small.getpixel((i, j)) > 40:
            idx = j*W+i; bits[idx>>3] |= 1 << (idx & 7); n += 1
b = base64.b64encode(bytes(bits)).decode()
open(sys.argv[2], 'w').write(b)
print(n, len(b))
small.point(lambda v: 255 if v > 40 else 0).save(sys.argv[2] + '.png')
