# 小游戏代码包不收 .webp：把 luanshi/assets 下的图转成 PNG（有透明）或 JPG（不透明），输出到 <out>/res/assets，
# 并写 <out>/res_jpg.json（哪些文件变成了 .jpg），build.mjs --wxres=<out> 读它，前端 resUrl 按表换扩展名。
# 用法：python mg/tools/webp2wx.py ../assets ../minigame_server
import json, os, shutil, sys
from PIL import Image

src, out = sys.argv[1], sys.argv[2]
dst = os.path.join(out, 'res', 'assets')
if os.path.isdir(dst):
    shutil.rmtree(dst)
jpg, total = [], 0
for root, _, files in os.walk(src):
    for f in files:
        p = os.path.join(root, f)
        rel = os.path.relpath(p, src).replace('\\', '/')
        o = os.path.join(dst, rel)
        os.makedirs(os.path.dirname(o), exist_ok=True)
        if not f.endswith('.webp'):
            if f.endswith('.json'):
                shutil.copyfile(p, o)
                total += os.path.getsize(o)
            continue
        im = Image.open(p)
        alpha = im.mode in ('RGBA', 'LA') or 'transparency' in im.info
        if alpha:
            im = im.convert('RGBA')
            alpha = im.getchannel('A').getextrema()[0] < 250
        if alpha:
            q = im.quantize(colors=256, method=Image.Quantize.FASTOCTREE)
            o = o[:-5] + '.png'
            q.save(o, optimize=True)
        else:
            o = o[:-5] + '.jpg'
            im.convert('RGB').save(o, quality=84, optimize=True, progressive=False)
            jpg.append('assets/' + rel)
        total += os.path.getsize(o)
with open(os.path.join(out, 'res_jpg.json'), 'w', encoding='utf-8') as fp:
    json.dump(sorted(jpg), fp, ensure_ascii=False)
print('done', 'jpg', len(jpg), 'total MB', round(total / 1048576, 1))
