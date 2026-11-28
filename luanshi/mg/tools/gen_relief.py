# 郡图地势图（构建期渲染）：按郡图数据（山的范围、六角格地形、河、路、县城）算高度场，
# 画山体阴影、林木、农田、水系，铺纸张肌理。和行军用的六角格地形一致：格子是山地的地方画面上就是山。
# 用法：python gen_relief.py <county_map.json> <输出.webp>
import sys, json, math
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

src, dst = sys.argv[1], sys.argv[2]
cm = json.load(open(src, encoding='utf8'))
N, OUT = 1024, 2048
rng = np.random.default_rng(184)
P = lambda pt, n=N: (pt[0] / 100 * n, pt[1] / 100 * n)

def fbm(n, scale, octaves=5, seed=0, ridged=False):
    r = np.random.default_rng(seed); out = np.zeros((n, n)); amp = 1; tot = 0
    for o in range(octaves):
        g = ndimage.gaussian_filter(r.standard_normal((n, n)), sigma=max(.8, scale / (2 ** o)), mode='wrap')
        g = (g - g.mean()) / (g.std() + 1e-9)
        if ridged: g = 1 - np.abs(np.tanh(g * .8))
        out += g * amp; tot += amp; amp *= .52
    out /= tot
    return (out - out.min()) / (out.max() - out.min())

def warp(a, s, amp, seed):
    n = a.shape[0]; yy, xx = np.mgrid[0:n, 0:n].astype(np.float64)
    dx = (fbm(n, s, 4, seed) - .5) * amp; dy = (fbm(n, s, 4, seed + 1) - .5) * amp
    return ndimage.map_coordinates(a, [yy + dy, xx + dx], order=1, mode='nearest')

def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

# ---------- 高度场 ----------
# 1) 六角格地形：山地 1、丘陵 .4，铺成软场
hx = cm['hex']; hf = np.zeros((N, N))
for i, t in enumerate(hx['t']):
    v = {'m': 1.0, 'h': .4, 'g': .55}.get(t, 0)
    if not v: continue
    q, r = i % hx['cols'], i // hx['cols']
    x, y = hx['R'] * 1.5 * q, hx['R'] * math.sqrt(3) * (r + (q % 2) * .5)
    X, Y = int(x / 100 * N), int(y / 100 * N)
    if 0 <= X < N and 0 <= Y < N: hf[Y, X] = v
cell = hx['R'] / 100 * N
hf = ndimage.grey_dilation(hf, size=(int(cell * 1.6), int(cell * 1.6)))
hf = ndimage.gaussian_filter(hf, cell * .55)
# 2) 山的范围（多边形）：带符号距离，边缘扭曲，不再是硬边
mf = np.zeros((N, N))
for k, m in enumerate(cm['mountains']):
    im = Image.new('L', (N, N), 0); ImageDraw.Draw(im).polygon([P(p) for p in m['poly']], fill=255)
    mask = np.array(im) > 0
    sd = ndimage.distance_transform_edt(mask) - ndimage.distance_transform_edt(~mask)
    sd = warp(sd, 26, N * .07, 40 + k)
    H = 1.0 if m['kind'] == 'high' else .5
    mf = np.maximum(mf, smoothstep(-N * .03, N * (.07 if m['kind'] == 'high' else .035), sd) * H)
base = np.maximum(warp(hf, 22, N * .04, 7), mf * .9)
base = ndimage.gaussian_filter(base, 3)
# 3) 地貌细节：山脊噪声（扭曲过的）乘在山区，平原只有很轻的起伏
ridge = warp(fbm(N, 38, 6, 11, ridged=True), 30, N * .05, 12)
hills = fbm(N, 50, 4, 13)
h = base * (.35 + .75 * ridge ** 1.6) + hills * .05 + base ** 2 * .25
# 4) 河谷：河道两侧下切，形成谷地
def meander(pts, seed, amp, n=7):
    r = np.random.default_rng(seed); pts = [np.array(p, float) for p in pts]
    for _ in range(n):   # 中点位移：每轮把每段一分为二，中点往法线方向偏一点
        out = [pts[0]]
        for a, b in zip(pts, pts[1:]):
            m = (a + b) / 2; d = b - a; L = np.hypot(*d) + 1e-9; nrm = np.array([-d[1], d[0]]) / L
            out += [m + nrm * r.normal() * L * amp, b]
        pts = out; amp *= .92
    return pts
RW = {'淯水': 1.0, '湍水': .8, '滍水': .8, '颍水': .8}
rivers = [(r['name'], meander(r['pts'], 70 + i, .13)) for i, r in enumerate(cm['rivers'])]
riv = Image.new('L', (N, N), 0); dr = ImageDraw.Draw(riv)
for _, pts in rivers: dr.line([P(p) for p in pts], fill=255, width=2)
dist_r = ndimage.distance_transform_edt(np.array(riv) == 0)
h = h * (1 - .55 * np.exp(-dist_r / (N * .025))) - np.exp(-dist_r / (N * .008)) * .03
h = ndimage.gaussian_filter(h, .8)
h = (h - h.min()) / (h.max() - h.min())
hU = np.array(Image.fromarray((h * 65535).astype(np.uint16)).resize((OUT, OUT), Image.BICUBIC), dtype=np.float64) / 65535
hU += (fbm(OUT, 3, 3, 99) - .5) * .012 * smoothstep(.1, .3, hU)

# ---------- 光照：西北光源 + 环境遮蔽 ----------
gy, gx = np.gradient(hU * 260)
az, alt = math.radians(315), math.radians(38)
slope = np.arctan(np.hypot(gx, gy)); aspect = np.arctan2(-gx, gy)
shade = np.clip(np.sin(alt) * np.cos(slope) + np.cos(alt) * np.sin(slope) * np.cos(az - aspect), 0, 1)
ao = np.clip(1 - (ndimage.gaussian_filter(hU, 18) - hU) * 4, .6, 1)    # 沟谷偏暗
steep = np.clip(np.hypot(gx, gy) / 3.5, 0, 1)

# ---------- 配色 ----------
def lerp(a, b, t): return np.array(a) * (1 - t[..., None]) + np.array(b) * t[..., None]
plain = lerp((176, 172, 118), (158, 164, 106), fbm(OUT, 90, 3, 21))           # 平原：黄绿深浅
hillc = (130, 138, 92); mtn = (106, 112, 78); rock = (138, 124, 104); peak = (176, 168, 150)
col = plain
col = col * (1 - smoothstep(.1, .3, hU)[..., None]) + lerp(hillc, mtn, smoothstep(.3, .55, hU)) * smoothstep(.1, .3, hU)[..., None]
rk = smoothstep(.45, .8, hU) * (.4 + .6 * steep)                                 # 高处、陡处露岩
col = col * (1 - rk[..., None]) + np.array(rock) * rk[..., None]
pk = smoothstep(.82, .97, hU) * .7
col = col * (1 - pk[..., None]) + np.array(peak) * pk[..., None]
# 林木：坡上成片的深绿，细颗粒
fn = fbm(OUT, 4, 3, 7); band = smoothstep(.12, .25, hU) * (1 - smoothstep(.6, .8, hU))
fm = np.clip((fn - .48) * 5, 0, 1) * band * .6
col = col * (1 - fm[..., None]) + np.array((62, 84, 52)) * fm[..., None]
# 河边更绿（湿地、菜园），平原大片的深浅
wet = np.exp(-np.array(Image.fromarray(dist_r.astype(np.float32)).resize((OUT, OUT), Image.BILINEAR)) / (N * .02))
lowm = (1 - smoothstep(.1, .22, hU))
col = col * (1 - (wet * .35 * lowm)[..., None]) + np.array((128, 150, 92)) * (wet * .35 * lowm)[..., None]
patch = fbm(OUT, 40, 4, 23)
col = col * (1 - (lowm * .25)[..., None]) + lerp((150, 150, 96), (192, 180, 120), patch) * (lowm * .25)[..., None]
# 农田：平地上铺满一块块的田（每片地顺一个方向），县城周围更密更清楚
fi = Image.new('L', (OUT, OUT), 0); fe = Image.new('L', (OUT, OUT), 0); fd = ImageDraw.Draw(fi); ed = ImageDraw.Draw(fe)
def fields(cx, cy, R, n, ang0):
    for _ in range(n):
        a = rng.uniform(0, 2 * math.pi); dd = R * rng.uniform(0, 1) ** .7; x, y = cx + dd * math.cos(a), cy + dd * math.sin(a)
        w, hh = rng.uniform(6, 16), rng.uniform(4, 10); ang = ang0 + rng.normal(0, .08)
        pts = [(x + dx * math.cos(ang) - dy * math.sin(ang), y + dx * math.sin(ang) + dy * math.cos(ang)) for dx, dy in [(-w, -hh), (w, -hh), (w, hh), (-w, hh)]]
        fd.polygon(pts, fill=int(rng.uniform(40, 255))); ed.polygon(pts, outline=255)
for gx_ in range(0, OUT, 160):
    for gy_ in range(0, OUT, 160): fields(gx_ + 80, gy_ + 80, 110, 50, rng.uniform(0, math.pi))
for t in cm['towns']:
    cx, cy = P(t['at'], OUT); fields(cx, cy, OUT * (.07 if t.get('big') else .05), 420 if t.get('big') else 260, rng.uniform(0, math.pi))
near = np.zeros((OUT, OUT)); yy0, xx0 = np.mgrid[0:OUT, 0:OUT]
for t in cm['towns']:
    cx, cy = P(t['at'], OUT); near = np.maximum(near, np.exp(-((xx0 - cx) ** 2 + (yy0 - cy) ** 2) / (2 * (OUT * .05) ** 2)))
farm = np.array(fi, dtype=np.float64) / 255; edge = np.array(fe, dtype=np.float64) / 255
okf = lowm * np.clip(1 - wet * 1.5, 0, 1)
fa = (farm > 0) * okf * (.14 + .26 * near)
tone = lerp((140, 152, 86), (204, 188, 118), farm)
col = col * (1 - fa[..., None]) + tone * fa[..., None]
col = col * (1 - (edge * okf * (.02 + .05 * near))[..., None])
# 打光
col = col * ((.42 + .78 * shade) * ao)[..., None]
# 纸面：细颗粒、暖调、四边压暗
col += (fbm(OUT, 1, 2, 55) - .5)[..., None] * 14
yy, xx = np.mgrid[0:OUT, 0:OUT] / OUT
vig = 1 - .25 * (((xx - .5) * 1.8) ** 2 + ((yy - .5) * 1.8) ** 2)
col = col * vig[..., None] * np.array((1.04, 1.0, .9))
img = Image.fromarray(np.clip(col, 0, 255).astype(np.uint8), 'RGB')

# ---------- 水系、道路：2 倍画再缩回，抗锯齿 ----------
S2 = 2; big = img.resize((OUT * S2, OUT * S2), Image.BICUBIC); d = ImageDraw.Draw(big, 'RGBA')
Q = lambda pt: (pt[0] / 100 * OUT * S2, pt[1] / 100 * OUT * S2)
for name, pts in rivers:
    pp = [Q(p) for p in pts]; n = len(pp); wmax = RW.get(name, .6) * 14 * S2
    segs = [pp[int(n * k / 4):int(n * (k + 1) / 4) + 1] for k in range(4)]   # 分四段，上游细、下游宽，每段用圆角连接
    for layer, (fc, add, mul) in enumerate([((96, 116, 96, 120), 5 * S2, 1), ((84, 118, 122, 255), 0, 1), ((140, 170, 164, 80), 0, .32)]):
        for k, sg in enumerate(segs):
            w = wmax * (.5 + .5 * (k + .5) / 4)
            d.line(sg, fill=fc, width=max(2, int(w * mul + add)), joint='curve')
            for q in (sg[0], sg[-1]):
                rr = max(1, (w * mul + add) / 2); d.ellipse([q[0] - rr, q[1] - rr, q[0] + rr, q[1] + rr], fill=fc)
for i, r in enumerate(cm['roads']):
    pts = [Q(p) for p in meander(r['pts'], 300 + i, .04, 5)]; w = (5 if r.get('main') else 3) * S2
    d.line(pts, fill=(110, 80, 50, 110), width=int(w + 2 * S2), joint='curve')
    d.line(pts, fill=(204, 176, 120, 200), width=int(w), joint='curve')
img = big.resize((OUT, OUT), Image.LANCZOS)
img.save(dst, 'WEBP', quality=86, method=6)
print('saved', dst, img.size)
