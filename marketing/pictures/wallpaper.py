# python marketing/pictures/wallpaper.py light|dark (needs numpy and Pillow)
# Our own wallpaper: wide folds of light, in the blue of a fresh Windows desktop. Computed, so nobody else's picture.
import numpy as np
from PIL import Image
W, H, S = 2000, 1300, 1
y, x = np.mgrid[0:H*S, 0:W*S].astype(np.float32)
x = x / (W*S); y = y / (H*S) * H / W
def mix(a, b, t): return a + (b - a) * t[..., None]
def smooth(t): t = np.clip(t, 0, 1); return t*t*(3-2*t)
def make(dark, name):
    c = lambda *v: np.array(v, np.float32) / 255
    top, low = (c(17, 24, 46), c(6, 10, 22)) if dark else (c(226, 238, 249), c(176, 208, 238))
    img = mix(top, low, smooth(x*.55 + y*.9))
    # centre, radius, squash, turn of every fold, from the back to the front
    folds = [(1.02,.10,.62,1.25,-.5),(.98,.20,.56,1.3,-.35),(.95,.31,.50,1.35,-.2),(.93,.42,.44,1.42,-.05),(.93,.52,.375,1.5,.12),(.95,.61,.30,1.55,.3),(.99,.68,.22,1.6,.5)]
    n = len(folds)
    for i, (cx, cy, r, sq, a) in enumerate(folds):
        dx, dy = x - cx, y - cy
        u = dx*np.cos(a) + dy*np.sin(a); v = (-dx*np.sin(a) + dy*np.cos(a)) * sq
        ang = np.arctan2(v, u)
        d = r * (1 + .05*np.sin(2*ang + i*.9) + .03*np.sin(3*ang - i*.5)) - np.hypot(u, v)   # >0 inside
        shade = np.exp(-np.clip(-d, 0, None) / (.045 if dark else .035)) * (d <= 0) * (.34 if dark else (.10 if i == 0 else .26 if i > 1 else .16))
        img = mix(img, img * (c(20, 20, 30) if dark else c(30, 92, 190)), shade)  # shadow on what lies behind
        t = i / (n - 1)
        rim = (c(70, 128, 230) if dark else mix(c(222, 240, 254), c(150, 204, 252), np.array(t)))
        mid = mix(c(28, 74, 178) if dark else c(112, 178, 240), c(20, 60, 170) if dark else c(44, 122, 226), np.array(t))
        deep = mix(c(9, 26, 80) if dark else c(40, 112, 214), c(6, 18, 62) if dark else c(14, 68, 178), np.array(t))
        s = np.clip(d, 0, None)
        col = mix(np.broadcast_to(rim, img.shape), np.broadcast_to(mid, img.shape), smooth(s / .075))
        col = mix(col, np.broadcast_to(deep, img.shape), smooth((s - .03) / .17))
        sheen = .5 + .5*np.cos(ang*1.0 + 2.2 + i*.35)
        col = mix(col, np.broadcast_to(rim, img.shape), .30*sheen*np.exp(-s/.13))
        img = mix(img, col, np.clip(d * W * .8 + .5, 0, 1))
    img += (np.random.default_rng(1).random(img.shape[:2])[..., None] - .5) / 200
    Image.fromarray((np.clip(img, 0, 1) * 255 + .5).astype(np.uint8)).save(f'marketing/site/img/{name}.jpg', quality=84, optimize=True, progressive=True)
import sys
make(sys.argv[1] == 'dark', 'wall-' + sys.argv[1])
