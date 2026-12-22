"""Writes story.json for 'Never Blow Out a Candle Twice'. Run: .venv/bin/python projects/never-blow-twice/make_story.py"""
import json, math, os, re

HERE = os.path.dirname(os.path.abspath(__file__))
W = json.load(open(os.path.join(HERE, "words.json"), encoding="utf-8"))["words"]
fr = lambda i: round(W[i]["t"] * 30)
TOKS = [re.sub(r"[^a-z0-9]", "", w["w"].lower()) for w in W]
LAST = [0]

def C(phrase):
    """Advance cursor to the next occurrence of phrase (used for shot start cues in chronological order)."""
    seq = [re.sub(r"[^a-z0-9]", "", t.lower()) for t in phrase.split()]
    for i in range(LAST[0], len(TOKS) - len(seq) + 1):
        if TOKS[i:i + len(seq)] == seq:
            LAST[0] = i
            return i
    raise ValueError("phrase not found after %d: %s" % (LAST[0], phrase))

def P(phrase, from_idx=None):
    """Find phrase without advancing LAST (used for sub-cues inside a shot)."""
    start = LAST[0] if from_idx is None else from_idx
    seq = [re.sub(r"[^a-z0-9]", "", t.lower()) for t in phrase.split()]
    for i in range(start, len(TOKS) - len(seq) + 1):
        if TOKS[i:i + len(seq)] == seq:
            return i
    raise ValueError("sub-phrase not found after %d: %s" % (start, phrase))

# ---- Looks & warm channel grading
BLUE_SKY = {
    "top": "#4c84d8", "horizon": "#b6d4f4", "gradientHeight": 0.5, "haze": "#e4eef9",
    "hazeHeight": 0.06, "cloudLight": "#ffffff", "cloudDark": "#aebcd8", "cloudCover": 0.36, "cloudScale": 1.3, "cloudSeed": 7,
}
WARM_POST = {
    "toneMapping": "none", "exposure": 1.0,
    "bloom": {"strength": 0.32, "radius": 0.6, "threshold": 0.94},
    "ao": {"radius": 1.2, "intensity": 1.0},
    "grade": {"saturation": 1.12, "contrast": 1.02, "lift": [0, 0, 0], "gain": [1.10, 1.01, 0.88], "gamma": 1, "vignette": 0},
}
DAY_WARM = {
    "sky": BLUE_SKY,
    "fog": {"color": "#cfdcf2", "density": 0.0028},
    "post": WARM_POST,
    "lights": {
        "hemi": {"sky": "#dfe6ff", "ground": "#9a948c", "intensity": 0.95},
        "key": {"color": "#fff0d8", "intensity": 3.2, "from": [0.55, 0.62, 0.6], "shadow": True},
    },
}
DAY_STREET_FOG = {"sky": BLUE_SKY, "fog": {"color": "#c4d2ec", "density": 0.0028}, "post": WARM_POST}
KITCH_L = {
    "lights": {"hemi": {"sky": "#e6ddd2", "ground": "#8a7a6a", "intensity": 1.55}, "key": {"color": "#ffe6c0", "intensity": 2.5, "from": [-0.55, 0.6, 0.6], "shadow": True}},
    "post": WARM_POST,
}
DUSK_WARM = {
    "sky": {"top": "#6d4c7a", "horizon": "#d68d7a", "gradientHeight": 0.5, "haze": "#df9b86", "hazeHeight": 0.04, "cloudLight": "#f7c9ad", "cloudDark": "#5a3d66", "cloudCover": 0.32, "cloudScale": 1.2, "cloudSeed": 4},
    "fog": {"color": "#9e6b78", "density": 0.0032},
    "lights": {"hemi": {"sky": "#9a7694", "ground": "#3a2224", "intensity": 0.85}, "key": {"color": "#ffbc94", "intensity": 2.2, "from": [0.5, 0.28, 0.7], "shadow": True}},
    "post": {**WARM_POST, "exposure": 0.88, "grade": {"saturation": 1.15, "contrast": 1.04, "lift": [0, 0, 0], "gain": [1.14, 0.98, 0.86], "gamma": 1, "vignette": 0}},
}
NIGHT_DARK = {
    "sky": {"top": "#121a2a", "horizon": "#2e3952", "gradientHeight": 0.5, "haze": "#333f5a", "hazeHeight": 0.03, "cloudLight": "#445170", "cloudDark": "#192234", "cloudCover": 0.3, "cloudScale": 1.1, "cloudSeed": 9},
    "fog": {"color": "#232b3e", "density": 0.0040},
    "lights": {"hemi": {"sky": "#6b7c9e", "ground": "#222836", "intensity": 1.25}, "key": {"color": "#adc4e8", "intensity": 1.85, "from": [-0.35, 0.6, 0.8], "shadow": True}},
    "post": {"toneMapping": "none", "exposure": 0.86, "bloom": {"strength": 0.25, "radius": 0.6, "threshold": 0.94}, "ao": {"radius": 1.3, "intensity": 1.0}, "grade": {"saturation": 0.98, "contrast": 1.04, "lift": [0, 0, 0], "gain": [0.98, 1.00, 1.08], "gamma": 1, "vignette": 0}},
}
NIGHT_WARM = {
    "sky": {"top": "#281514", "horizon": "#754234", "gradientHeight": 0.5, "haze": "#804938", "hazeHeight": 0.04, "cloudLight": "#824b3a", "cloudDark": "#2e1916", "cloudCover": 0.25, "cloudScale": 1.1, "cloudSeed": 3},
    "fog": {"color": "#5e3326", "density": 0.0036},
    "lights": {"hemi": {"sky": "#9a6b5c", "ground": "#361e18", "intensity": 1.05}, "key": {"color": "#ffcea0", "intensity": 2.6, "from": [-0.35, 0.58, 0.8], "shadow": True}},
    "post": {"toneMapping": "none", "exposure": 0.88, "bloom": {"strength": 0.30, "radius": 0.70, "threshold": 0.94}, "ao": {"radius": 1.4, "intensity": 1.0}, "grade": {"saturation": 1.08, "contrast": 1.03, "lift": [0, 0, 0], "gain": [1.10, 0.99, 0.86], "gamma": 1, "vignette": 0}},
}

SIGN_AWAY = {"sign": {"x": -9.55, "y": -80, "z": -18, "w": 4, "h": 7, "panel": "#786a92", "trim": "#847690", "glyph": "#8f8068", "yaw": 0}}

SCENES = {
    "streetD":  dict(set="fireStreet", setParams={"bowls": None, "flames": False}, look="DAY_SUN", lookOverrides=DAY_STREET_FOG, shadow={"focus": [0, 0, -8], "extent": 44}),
    "streetDk": dict(set="fireStreet", setParams={"bowls": {"x": 7.6, "z0": -4, "z1": -90, "step": 14, "pedestal": "#5a524c", "bowl": "#1a1614", "scale": 1.1}, "flames": False, "houses": {"lit": 0.0}}, look="NIGHT_EMBER", lookOverrides=NIGHT_DARK, shadow={"focus": [0, 0, -8], "extent": 44}),
    "streetN":  dict(set="fireStreet", setParams={"bowls": {"x": 7.6, "z0": -4, "z1": -90, "step": 14, "pedestal": "#5a524c", "bowl": "#1a1614", "scale": 1.1}, "flames": True, "houses": {"lit": 0.75}}, look="NIGHT_EMBER", lookOverrides=NIGHT_WARM, shadow={"focus": [0, 0, -8], "extent": 44}),
    "kitchenD": dict(set="kitchen", setParams={"chairs": [], "table": None}, look="INTERIOR_NEUTRAL", lookOverrides=KITCH_L, shadow={"focus": [-4, 3, -3], "extent": 26}),
    "plazaD":   dict(set="tabletPlaza", setParams=SIGN_AWAY, look="DAY_COOL", lookOverrides=DAY_WARM, shadow={"focus": [0, 5, -8], "extent": 46}),
    "plazaDu":  dict(set="tabletPlaza", setParams=SIGN_AWAY, look="DUSK_MAGENTA", lookOverrides=DUSK_WARM, shadow={"focus": [0, 5, -8], "extent": 46}),
    "plazaDk":  dict(set="tabletPlaza", setParams=SIGN_AWAY, look="NIGHT_EMBER", lookOverrides=NIGHT_DARK, shadow={"focus": [0, 5, -8], "extent": 46}),
    "plazaN":   dict(set="tabletPlaza", setParams=SIGN_AWAY, look="NIGHT_EMBER", lookOverrides=NIGHT_WARM, shadow={"focus": [0, 5, -8], "extent": 46}),
    "courtN":   dict(set="fireCourtyard", look="NIGHT_EMBER", lookOverrides=NIGHT_WARM, shadow={"focus": [0, 0, -8], "extent": 50}),
}

def A(ch, x, z, yaw=0, face="neutralTalk", faces=(), clips=(), **kw):
    a = {"character": ch, "pos": [x, z], **({} if yaw is None else {"yaw": yaw}),
         "faces": [{"f": 0, "v": face}] + [{"word": w, "v": v} for w, v in faces]}
    if clips:
        a["clips"] = [({"clip": c, "word": w} if isinstance(w, int) and w >= 0 else {"clip": c, "at": -w - 1000}) for c, w in clips]
    a.update(kw)
    return a

TALKERS = {"neutralTalk", "bigHappy", "smug", "angryTalk", "dotSmile", "worried", "deadpan", "happyArcs", "angryFrown", "nervous", "laugh", "eyesClosedTalk"}
PAIR = {
    "neutralTalk": "eyesClosedTalk", "bigHappy": "laugh", "laugh": "bigHappy", "worried": "nervous",
    "nervous": "worried", "blank": "worried", "deadpan": "blank", "smug": "happyArcs",
    "dotSmile": "happyArcs", "happyArcs": "dotSmile", "angryFrown": "angryTalk", "angryTalk": "angryFrown",
    "hollowShock": "blank", "scream": "hollowShock", "grittedAngry": "angryTalk", "disgust": "deadpan",
}
HELD = lambda clip: (clip, -990)
shots = []

def cam(target, frm, push=0.28, whip=None, shake=None, fov=47, rise=0, pan=None, to=None, drift=3.2):
    t = list(target)
    p0 = list(frm)
    near = math.dist(p0, t) < 9.5
    if to:
        p1 = list(to)
    else:
        k = min(push, 0.065) if near else push * 1.2
        p1 = [p0[i] + (t[i] - p0[i]) * k for i in range(3)]
        p1[1] += rise
        d = drift * (0.4 if near else 1.0) * (1 if len(shots) % 2 == 0 else -1)
        p1[0] += d
    keys = []
    if whip:
        keys += [{"f": -1, "pos": p0, "target": [t[0] + whip, t[1], t[2]]}, {"f": 4, "pos": p0, "target": t, "ease": "easeOutCubic"}]
    else:
        keys += [{"u": 0, "pos": p0, "target": t}]
    t1 = pan if pan else [t[0] + (0.4 if near else 1.0) * (1 if len(shots) % 2 == 0 else -1), t[1], t[2]]
    keys += [{"u": 1, "pos": p1, "target": t1, "ease": "linear"}]
    c = {"fov": fov, "keys": keys}
    if shake:
        c["shake"] = shake
    return c

def med(x, z, side=3.2, dist=12.0, h=4.6, ty=4.3, push=0.24, drift=2.8, **kw):
    return cam([x, ty, z], [x + side, h, z + dist], push=push, drift=drift, **kw)

def close(x, z, side=1.5, dist=8.2, h=4.9, ty=4.7, push=0.06, drift=2.0, **kw):
    return cam([x, ty, z], [x + side, h, z + dist], push=push, drift=drift, **kw)

def wide(x, z, side=7, dist=29, h=8, ty=5, push=0.30, drift=4.5, **kw):
    return cam([x, ty, z], [x + side, h, z + dist], push=push, drift=drift, **kw)

def track(target, frm, delta, shake=None):
    t1 = [target[i] + delta[i] for i in range(3)]
    p1 = [frm[i] + delta[i] for i in range(3)]
    c = {"fov": 47, "keys": [{"u": 0, "pos": list(frm), "target": list(target)}, {"u": 1, "pos": p1, "target": t1, "ease": "linear"}]}
    if shake:
        c["shake"] = shake
    return c

IMPACT = lambda f=0: [{"f0": f, "f1": f + 10, "ampDeg": [0.5, 0.5], "mode": "alt", "decay": 0.75}]
def props(*items): return {"type": "props", "items": [dict(i) for i in items]}
def crowd(area, n, pal="fire", facing=0, cheer=0.0, seed=1, **kw):
    return {"palette": pal, "count": n, "area": list(area), "facing": facing, "cheer": cheer, "seed": seed, **kw}

def TOWN(seed=1, cheer=0.0, mood="calm", walk=0.45):
    w = dict(mood=mood, walk=walk, walkDir=0, bothWays=True)
    return [
        crowd([-8, -70, 12, -14], 32, "fire", 0, cheer, seed, **w),
        crowd([-8, -70, 12, -14], 24, "water", 0, cheer, seed + 7, **w),
        crowd([-8, -140, 14, -74], 24, "water", 0, cheer, seed + 3, **w),
    ]

def PLAZA_CROWD(seed=1, mood="calm", cheer=0.0, walk=0.25):
    return [
        crowd([-17, -2, -7.5, 9], 26, "fire", 115, cheer, seed, mood=mood, walk=walk),
        crowd([7.5, -2, 17, 9], 26, "water", -115, cheer, seed + 4, mood=mood, walk=walk),
        crowd([-17, -12, -8, -3], 14, "water", 115, cheer, seed + 8, mood=mood, walk=0.0),
    ]

def stall(x, z, col, rot=0):
    return [
        dict(shape="box", pos=[x, 1.3, z], size=[4.2, 2.6, 2.2], color="#7a5a3c", rotY=rot),
        dict(shape="box", pos=[x, 2.75, z], size=[4.4, 0.3, 2.4], color="#c9a878", rotY=rot),
        dict(shape="box", pos=[x - 2, 3.6, z - 1], size=[0.25, 7.2, 0.25], color="#5a4030"),
        dict(shape="box", pos=[x + 2, 3.6, z - 1], size=[0.25, 7.2, 0.25], color="#5a4030"),
        dict(shape="box", pos=[x, 7.3, z - 0.2], size=[5.2, 0.35, 3.4], color=col, rotX=14, rotY=rot),
        dict(shape="box", pos=[x - 1, 3.2, z], size=[0.9, 0.7, 0.9], color="#d84a3a"),
        dict(shape="cyl", pos=[x + 1.1, 3.3, z], size=[0.35, 0.8], color="#e8d8a8"),
    ]

def barrel(x, z):
    return [dict(shape="cyl", pos=[x, 0.9, z], size=[0.75, 1.8], color="#6a4a30"), dict(shape="cyl", pos=[x, 1.5, z], size=[0.78, 0.14], color="#2a2420")]

def banner(x, z, col):
    return [dict(shape="cyl", pos=[x, 5, z], size=[0.14, 10], color="#4a3a30"), dict(shape="box", pos=[x + 0.9, 8.2, z], size=[1.7, 3.2, 0.08], color=col)]

def MAILBOX(x, z, yaw=0):
    sx, cz = math.sin(math.radians(yaw)), math.cos(math.radians(yaw))
    return [
        dict(shape="box", pos=[x, 0.7, z], size=[0.35, 1.4, 0.35], color="#5a4030", rotY=yaw),
        dict(shape="box", pos=[x, 2.0, z], size=[2.2, 1.5, 1.4], color="#d9a441", rotY=yaw),
        dict(shape="box", pos=[x + sx * 0.72, 2.0, z + cz * 0.72], size=[0.12, 1.2, 1.1], color="#b9832e", rotY=yaw + 90),
        dict(shape="box", pos=[x - sx * 0.9, 3.0, z - cz * 0.9], size=[0.9, 0.16, 0.16], color="#c8382c", rotY=yaw),
    ]

def seven_stairs_bg(x=11.5, z=-19):
    """Shared universe detail: Seven's 7-step staircase with a warm-coloured bottom step."""
    it = []
    for i in range(7):
        col = "#c2b096" if i == 0 else ("#8f9299" if i % 2 else "#7e828a")
        it.append(dict(shape="box", pos=[x, (i + 1) * 0.32, z - i * 0.85], size=[3.8, (i + 1) * 0.64, 0.85], color=col))
    return it

def candle(x, y, z, h=0.9, r=0.22, lit=True):
    it = [
        dict(shape="cyl", pos=[x, y + 0.08, z], size=[r * 1.6, 0.16], color="#c9a13a"),
        dict(shape="cyl", pos=[x, y + 0.16 + h / 2, z], size=[r, h], color="#f2e6cf"),
        dict(shape="cyl", pos=[x, y + 0.16 + h + 0.08, z], size=[0.04, 0.18], color="#1e1816"),
    ]
    if lit:
        it.append(dict(shape="box", pos=[x, y + 0.16 + h + 0.28, z], size=[0.18, 0.28, 0.18], color="#ffd266", glow=1.6))
    return it

def beacon_pedestal(x=0, z=-7, lit=True):
    it = [
        dict(shape="box", pos=[x, 0.6, z], size=[4.6, 1.2, 4.6], color="#6f737d"),
        dict(shape="cyl", pos=[x, 2.7, z], size=[1.35, 3.0], color="#585c66"),
        dict(shape="cyl", pos=[x, 4.4, z], size=[1.9, 0.6], color="#2a2422"),
        dict(shape="cyl", pos=[x, 5.2, z], size=[0.6, 1.4], color="#f2e6cf"),
    ]
    fx = []
    if lit:
        fx.append({"type": "flame", "pos": [x, 5.9, z], "size": 1.6, "gain": 1.0, "light": 11, "reach": 22})
    return it, fx

def lantern_post(x, z, lit=True):
    return [
        dict(shape="cyl", pos=[x, 3.4, z], size=[0.2, 6.8], color="#38302c"),
        dict(shape="box", pos=[x, 6.9, z], size=[1.1, 1.3, 1.1], color="#ffd27a" if lit else "#252932", glow=1.2 if lit else 0),
        dict(shape="box", pos=[x, 7.7, z], size=[1.4, 0.25, 1.4], color="#26201e"),
    ]

def snuffer_prop(x, y, z):
    return [
        dict(shape="cyl", pos=[x, y + 0.05, z], size=[0.42, 0.12], color="#c9a13a"),
        dict(shape="box", pos=[x + 0.55, y + 0.25, z], size=[1.1, 0.12, 0.12], color="#b88d2c"),
    ]

STREET_DRESS = (
    stall(-6.6, -36, "#c8382c", 8) + stall(7.5, -46, "#2f8f83", -10)
    + barrel(-8.4, -3) + barrel(9, -15)
    + banner(-8.8, -12, "#c8382c") + banner(11, -24, "#e8b83a")
    + MAILBOX(-8.6, -18)
)
PLAZA_BASE = barrel(-8.5, -16) + barrel(8.5, -17) + banner(-13.5, -20, "#e8b83a") + banner(13.5, -20, "#c8382c") + MAILBOX(-11.5, -5, 25) + seven_stairs_bg(11.5, -19)
KITCHEN_DRESS = [
    dict(shape="box", pos=[-10.5, 3.2, -10], size=[5, 6.4, 1.4], color="#8a5a3a"),
    dict(shape="box", pos=[3, 1.6, -9.8], size=[3.4, 3.2, 2], color="#3a3a40"),
    dict(shape="cyl", pos=[2.4, 3.55, -9.8], size=[0.6, 0.7], color="#b0b4ba"),
    dict(shape="box", pos=[-3, 7.2, -10.8], size=[2.6, 2, 0.15], color="#e8d8a8"),
    dict(shape="box", pos=[-2, 0.03, -4], size=[11, 0.06, 7], color="#9a3a34"),
    dict(shape="box", pos=[-2, 0.045, -4], size=[9.6, 0.06, 5.6], color="#c8a46a"),
    dict(shape="box", pos=[-1.0, 1.1, -7.8], size=[5.4, 2.2, 1.8], color="#7a5436"),
]

def plaza_props(lit=True, beacon_lit=True):
    it = list(PLAZA_BASE)
    bp, fx = beacon_pedestal(0, -7, lit=beacon_lit)
    it += bp
    for lx, lz in [(-6.5, -9), (6.5, -9), (-11, -15), (11, -15)]:
        it += lantern_post(lx, lz, lit=lit)
        if lit:
            fx.append({"type": "flame", "pos": [lx, 7.8, lz], "size": 0.75, "gain": 0.8, "light": 0})
    return it, fx

def S(id, cue, scene, actors, camera, vfx=(), crowds=(), sound=None, sfx=(), dress=True, **over):
    if scene in ("plazaD", "plazaDu", "plazaDk", "plazaN"):  # keep faces turned toward the +Z camera
        for a in actors:
            if a.get("yaw") is not None and 150 <= a["yaw"] <= 210:
                a["yaw"] -= 180
    vfx = list(vfx)
    if dress:
        if scene in ("streetD", "streetDk", "streetN"):
            lit = scene in ("streetD", "streetN")
            st = list(STREET_DRESS) + lantern_post(-7.8, -10, lit=lit) + lantern_post(8.2, -22, lit=lit)
            vfx.append(props(*st))
        elif scene == "kitchenD":
            vfx.append(props(*KITCHEN_DRESS))
        elif scene in ("plazaD", "plazaDu", "plazaDk", "plazaN"):
            it, fx = plaza_props(lit=(scene != "plazaDk"), beacon_lit=(scene in ("plazaD", "plazaDu", "plazaN")))
            vfx = [props(*it)] + fx + vfx
    for i, a in enumerate(actors):
        if a.get("talk") is False:
            del a["talk"]
        elif "talk" not in a and i == 0 and a["faces"][0]["v"] in TALKERS:
            a["talk"] = True
    s = {"id": f"{len(shots) + 1:02d}_{id}", "cue": cue, **json.loads(json.dumps(SCENES[scene])), "actors": actors, "camera": camera}
    if vfx:
        s["vfx"] = list(vfx)
    if crowds:
        s["crowds"] = list(crowds)
    if sound:
        s["sound"] = sound
    if sfx:
        s["sfx"] = list(sfx)
    for k, v in over.items():
        if isinstance(v, dict) and isinstance(s.get(k), dict):
            s[k] = {**s[k], **v}
        else:
            s[k] = v
    shots.append(s)
    return s

# ================================================================ A. THE WORLD & LAW (Daytime)
S("world-candles", C("In this world"), "streetD",
  [A("twice", -1.5, -5, 15, "neutralTalk"), A("folk1", 3.5, -8, -20, "dotSmile", talk=False)],
  wide(0, -10, side=7, dist=24, h=8, ty=4.8, whip=9),
  vfx=[props(*(candle(-0.6, 2.75, -10.5, 1.0, 0.25, True) + candle(1.2, 2.75, -10.5, 0.8, 0.22, True)))],
  crowds=TOWN(1, walk=0.5), sound="whoosh", sfx=[{"type": "whoosh_air", "at": 0}])

c2 = C("You see")
S("blow-once", c2, "kitchenD",
  [A("twice", -4, -3, 18, "neutralTalk", clips=[("pointUp", P("blow out", c2))])],
  med(-4, -3, side=3.4, dist=11.5, push=0.28),
  vfx=[props(*(candle(-1.4, 2.2, -7.8, 1.0, 0.25, False) + candle(-0.2, 2.2, -7.8, 0.85, 0.22, True))),
       {"type": "steam", "pos": [-1.4, 3.4, -7.8], "count": 10, "spread": 0.6, "rise": 2.4, "size": 2.0, "opacity": 0.35}],
  sfx=[{"type": "transition", "at": 0}, {"type": "hiss", "word": P("blow out", c2), "gain": -6}])

S("smoke-sleeps", C("and the smoke"), "kitchenD",
  [A("twice", -4, -3, 18, "eyesClosedTalk", faces=[(C("morning"), "dotSmile")])],
  med(-1.8, -5.5, side=-3.0, dist=10.5, h=4.6, ty=4.0, push=0.26),
  vfx=[props(*(candle(-1.4, 2.2, -7.8, 1.0, 0.25, False) + candle(-0.2, 2.2, -7.8, 0.85, 0.22, True))),
       {"type": "steam", "pos": [-1.4, 3.4, -7.8], "count": 12, "spread": 0.7, "rise": 2.8, "size": 2.2, "opacity": 0.4}])

S("morning-match", C("ready for"), "kitchenD",
  [A("twice", -4, -3, 12, "dotSmile", faces=[(P("fresh match"), "happyArcs")], clips=[("reachForward", P("fresh match"))])],
  close(-4, -3, side=-1.5),
  vfx=[props(*candle(-1.4, 2.2, -7.8, 1.0, 0.25, True)), {"type": "flame", "pos": [-1.4, 3.45, -7.8], "size": 0.9, "light": 6}],
  sfx=[{"type": "pop_soft_in", "word": P("fresh match")}])

c5 = C("One rule")
S("one-rule", c5, "plazaD",
  [A("twice", 0, 2.5, 5, "angryTalk", clips=[("pointUp", P("never blow", c5))], look=[0, -0.04])],
  med(0, 2.5, side=3.5, dist=13.5, ty=4.2, push=0.30, whip=9),
  crowds=PLAZA_CROWD(2, "calm", walk=0.3), sound="whoosh",
  sfx=[{"type": "transition", "at": 0}, {"type": "click", "at": 0}])

c6 = C("Blow twice")
S("drinks-fire", c6, "streetD",
  [A("twice", 0, -5, 10, "worried", faces=[(P("street fire", c6), "hollowShock")], look=[0, -0.04])],
  wide(0, -8, side=-6, dist=21, h=6.5, ty=4.6, push=0.28),
  vfx=[{"type": "steam", "pos": [-7.6, 2.8, -10], "count": 14, "spread": 1.2, "rise": 4, "size": 3}],
  crowds=TOWN(4, mood="worried", walk=0.55),
  sfx=[{"type": "hiss", "at": 2, "gain": -4}])

# ================================================================ B. NARRATOR + NORA + GRANDPA (Daytime)
c7 = C("And me")
S("me-forget", c7, "streetD",
  [A("twice", -1.5, -6, 15, "deadpan", faces=[(P("wicks I puffed", c7), "blank")], clips=[("shrugOut", P("forget", c7))])],
  med(-1.5, -6, side=-3.2, push=0.28, whip=-9),
  crowds=TOWN(5, walk=0.5), sound="whoosh", sfx=[{"type": "whoosh_air", "at": 0}])

c8 = C("Nora tags")
S("nora-tags", c8, "plazaD",
  [A("nora", -2.2, 1.5, 25, "bigHappy", clips=[("pointUp", P("tags every", c8))]),
   A("twice", 2.4, 2.2, -25, "blank", look=[-0.04, 0], talk=False)],
  med(0, 1.8, side=3.8, dist=13, ty=4.1, push=0.28),
  vfx=[props(*(candle(-2.2, 0.0, 3.2, 0.7, 0.2, True) + candle(-1.2, 0.0, 3.2, 0.7, 0.2, True)))],
  crowds=PLAZA_CROWD(6, "calm", walk=0.2), sfx=[{"type": "transition", "at": 0}, {"type": "pop_b", "word": P("tags", c8)}])

c9 = C("calls me Twice")
S("calls-twice", c9, "plazaD",
  [A("nora", -2.2, 1.5, 25, "laugh", faces=[(P("everyone does", c9), "smug")], talk=False),
   A("twice", 2.4, 2.2, -25, "hollowShock", faces=[(P("everyone does", c9), "deadpan")])],
  close(2.4, 2.2, side=1.6),
  crowds=PLAZA_CROWD(6, "calm", walk=0.2))

c10 = C("Grandpa says")
S("grandpa-says", c10, "kitchenD",
  [A("grandpa", -4, -3.5, 25, "dotSmile", faces=[(P("one thing", c10), "neutralTalk")], clips=[("pointUp", P("one thing", c10))])],
  med(-4, -3.5, side=3.2, dist=12.2, ty=4.6, push=0.18, drift=1.8),
  vfx=[props(*snuffer_prop(-1.8, 2.2, -7.8))],
  sfx=[{"type": "transition", "at": 0}])

c11 = C("Snuff with iron")
S("snuff-iron", c11, "kitchenD",
  [A("grandpa", -4, -3.5, 25, "neutralTalk", faces=[(P("kid", c11), "dotSmile")], clips=[HELD("pointUp")])],
  med(-3.2, -4.5, side=-2.8, dist=11.5, ty=4.5, push=0.20, drift=2.0),
  vfx=[props(*snuffer_prop(-1.8, 2.2, -7.8))])

c12 = C("Breath steals fire")
S("breath-steals", c12, "kitchenD",
  [A("grandpa", -4, -3.5, 45, "angryFrown", faces=[(P("steals fire", c12), "eyesClosedTalk")], clips=[HELD("pointUp")])],
  close(-4, -3.5, side=-1.5),
  vfx=[props(*snuffer_prop(-1.8, 2.2, -7.8))])

# ================================================================ C. THE TURN & FAILURES (Dusk -> Blackout Night)
S("solstice-dusk", C("Then came Solstice"), "plazaDu",
  [A("twice", -2.5, 4.5, 10, "worried", look=[0, -0.04]),
   A("folk1", 3.5, 3.0, -25, "nervous", talk=False)],
  wide(0, -1, side=8, dist=27, h=7.5, ty=5.2, whip=10),
  crowds=PLAZA_CROWD(9, "worried", walk=0.4), sound="whoosh",
  sfx=[{"type": "transition", "at": 0}, {"type": "riser", "at": 0, "lead": 1.84, "gain": -4}, {"type": "riser_fear", "at": 0, "gain": -7}])

S("whoosh-out", C("Whoosh"), "plazaDk",
  [A("twice", -2.5, 4.5, 15, "hollowShock")],
  cam([0, 4.8, -4], [5.5, 4.5, 14], push=0.28, shake=IMPACT(0), pan=[0, 6.2, -7]),
  vfx=[{"type": "steam", "pos": [0, 5.8, -7], "count": 18, "spread": 2.4, "rise": 5.5, "size": 3.8, "opacity": 0.45}],
  crowds=PLAZA_CROWD(10, "stunned", walk=0.0), sound="whoosh",
  sfx=[{"type": "whoosh_air", "at": 0}, {"type": "hiss", "at": 1, "gain": -3}])

c15 = C("Every plaza lantern")
S("snapped-black", c15, "plazaDk",
  [A("twice", -2.5, 4.5, 15, "hollowShock", faces=[(P("snapped black", c15), "scream")]),
   A("folk2", 4.0, 5.5, -20, "worried", talk=False)],
  wide(0, 0, side=-7.5, dist=24, h=6.5, ty=4.8, push=0.30),
  crowds=PLAZA_CROWD(11, "worried", walk=0.15),
  sfx=[{"type": "crowd_panic", "dur": "shot", "at": 0, "gain": -4}])

c16 = C("Nora bolted")
S("nora-shutters", c16, "streetDk",
  [A("nora", -5.5, -6, 35, "worried", clips=[("walk", -1000)], to=[-8.5, -7])],
  track([-6.5, 4.0, -6.5], [-1.5, 4.4, 5.5], [-2.5, 0, -1.5]),
  crowds=TOWN(12, mood="worried", walk=0.65),
  sfx=[{"type": "transition", "at": 0}, {"type": "hit", "word": P("bolted", c16)}])

c17 = C("Otis struck flint")
S("otis-flint", c17, "plazaDk",
  [A("otis", 0, 3.5, 10, "grittedAngry", faces=[(P("cold spark", c17), "disgust")], clips=[("castForward", P("struck", c17))])],
  med(0, 3.5, side=3.4, dist=11.5, ty=4.0, push=0.28, shake=IMPACT(4)),
  vfx=[{"type": "embers", "count": 45, "box": [2.2, 2.2, 2.2], "centre": [0, 3.2, 5.2], "rise": 1.2, "size": 0.25, "gain": 1.6}],
  crowds=PLAZA_CROWD(13, "worried", walk=0.0),
  sfx=[{"type": "transition", "at": 0}, {"type": "click", "word": P("flint", c17)}])

c18 = C("Bram swung")
S("bram-torch", c18, "plazaDk",
  [A("bram", -1.2, 4.0, -10, "angryTalk", faces=[(P("died fast", c18), "hollowShock")], clips=[("armsUp", P("swung", c18))])],
  med(-1.2, 4.0, side=-3.5, dist=12, ty=4.0, push=0.28, whip=-8),
  vfx=[{"type": "steam", "pos": [-1.2, 5.5, 5.2], "count": 10, "spread": 1.0, "rise": 3.0, "size": 2.4, "opacity": 0.4}],
  crowds=PLAZA_CROWD(14, "worried", walk=0.0), sound="whoosh",
  sfx=[{"type": "whoosh_short", "at": 0}, {"type": "hiss", "word": P("died", c18)}])

c19 = C("Mrs Vance counted")
S("vance-40", c19, "plazaDk",
  [A("vance", 1.2, 4.5, 190, "worried", faces=[(P("panicked", c19), "nervous"), (P("dropped", c19), "scream")], clips=[("pointUp", P("40 wicks", c19))], look=[0, -0.04])],
  med(1.2, 4.5, side=3.2, dist=11.5, ty=4.1, push=0.26),
  crowds=PLAZA_CROWD(15, "worried", walk=0.0),
  sfx=[{"type": "clock_tick", "dur": "shot", "at": 0, "gain": -8}, {"type": "hit", "word": P("dropped", c19)}])

S("no-ember", C("No ember caught"), "plazaDk",
  [A("twice", 0, 5.5, 180, "blank", look=[0, -0.04])],
  med(0, 5.5, side=-3.0, dist=12, ty=4.2, push=0.28),
  crowds=PLAZA_CROWD(16, "stunned", walk=0.0))

c21 = C("Night pressed hard")
S("night-pressed", c21, "plazaDk",
  [A("twice", 0, 5.5, 180, "worried", faces=[(P("hard", c21), "deadpan")])],
  close(0, 5.5, side=1.6),
  crowds=PLAZA_CROWD(16, "stunned", walk=0.0))

# ================================================================ D. THE REFRAME (Channel Turn Sting + Bell Pop)
TU = C("That's when I understood")
S("understood", TU, "plazaDk",
  [A("twice", 0, 5.5, 180, "hollowShock")],
  close(0, 5.5, side=-1.6),
  crowds=PLAZA_CROWD(18, "stunned", walk=0.0),
  sfx=[{"type": "pop", "word": TU, "gain": -2}, {"type": "click", "word": TU, "gain": -2}])

c23 = C("Snuff with iron")
S("quote-mentor", c23, "plazaDk",
  [A("twice", 0, 5.5, 175, "dotSmile", faces=[(P("Breath steals fire", c23), "neutralTalk")], clips=[("pointUp", P("Breath steals", c23))])],
  med(0, 5.5, side=3.4, dist=12, ty=4.2, push=0.30, whip=9),
  crowds=PLAZA_CROWD(18, "stunned", walk=0.0), sound="whoosh",
  sfx=[{"type": "riser", "at": 0, "lead": 1.84, "gain": -4}])

S("wind-starves", C("Wind starves"), "plazaDk",
  [A("twice", 0, 5.5, 180, "neutralTalk", look=[0, -0.04])],
  wide(0, -1, side=7.5, dist=24, h=6.5, ty=5.0, push=0.30, pan=[0, 5.5, -7]),
  crowds=PLAZA_CROWD(19, "stunned", walk=0.1))

c25 = C("Iron chokes smoke")
S("iron-chokes", c25, "plazaDk",
  [A("twice", 0, 5.5, 180, "smug", faces=[(P("never flame", c25), "bigHappy")], clips=[("handUpQuick", P("Iron", c25))])],
  med(0, 5.5, side=-3.2, dist=11.5, ty=4.2, push=0.26),
  crowds=PLAZA_CROWD(19, "worried", walk=0.15), sound="hit",
  sfx=[{"type": "bell_pop", "at": 0}])

# ================================================================ E. CLIMAX & RELIGHTING (Warm Firelight Night!)
S("grabbed-snuffer", C("I grabbed Grandpa's"), "kitchenD",
  [A("twice", -2.5, -3.5, None, "angryTalk", clips=[("runLeaning", -1000)], to=[-0.5, -6.0])],
  track([-1.5, 4.2, -4.5], [3.5, 4.6, 5.5], [1.8, 0, -2.5]),
  vfx=[props(*snuffer_prop(-1.5, 2.2, -7.8))],
  lookOverrides=NIGHT_WARM, sfx=[{"type": "transition", "at": 0}, {"type": "whoosh_quick", "at": 2}])

c27 = C("One match")
S("one-match", c27, "plazaN",
  [A("twice", 0, -2.5, 180, "deadpan", faces=[(P("no breath", c27), "smug")], clips=[("reachForward", P("match", c27))])],
  close(0, -2.5, side=1.6),
  crowds=PLAZA_CROWD(21, "worried", walk=0.0),
  sfx=[{"type": "transition", "at": 0}, {"type": "loading_soft", "dur": "shot", "at": 0, "gain": -7}])

c28 = C("Thock")
S("thock-light", c28, "plazaN",
  [A("twice", 0, -2.5, 180, "blank", faces=[(P("Thock", c28), "bigHappy")])],
  cam([0, 4.8, -6.5], [4.5, 4.2, 5.5], push=0.22, drift=2.8, shake=IMPACT(1)),
  vfx=[{"type": "embers", "count": 90, "box": [8, 6, 8], "centre": [0, 5.5, -7], "rise": 3.0, "size": 0.35}],
  crowds=PLAZA_CROWD(21, "worried", walk=0.0), sound="hit",
  sfx=[{"type": "pop_c", "at": 1}, {"type": "fire", "dur": "shot", "at": 0, "gain": -4}])

c29 = C("One lantern caught")
S("lantern-gold", c29, "plazaN",
  [A("twice", 0, -2.5, 180, "bigHappy", faces=[(P("caught gold", c29), "laugh")], clips=[("armsUp", P("gold", c29))])],
  wide(0, -4, side=-7, dist=24, h=6.5, ty=5.0, push=0.30),
  vfx=[{"type": "embers", "count": 120, "box": [14, 9, 14], "centre": [0, 6, -7], "rise": 3.2}],
  crowds=PLAZA_CROWD(22, "cheer", cheer=0.4, walk=0.15),
  sfx=[{"type": "pop_soft", "at": 0}, {"type": "fire", "dur": "shot", "at": 0, "gain": -4}])

S("snuffed-ash", C("I snuffed ash"), "streetN",
  [A("twice", -2.5, -4, None, "angryTalk", clips=[("runLeaning", -1000)], to=[-2.5, -18])],
  track([-2.5, 4.0, -7], [4.0, 4.6, 4], [0, 0, -11]),
  vfx=[{"type": "embers", "count": 180, "box": [24, 10, 32], "centre": [0, 5, -16], "rise": 2.8}],
  crowds=TOWN(24, cheer=0.3, mood="cheer", walk=0.4),
  sfx=[{"type": "transition", "at": 0}, {"type": "loading_anim", "dur": "shot", "at": 0, "gain": -7}, {"type": "fire", "dur": "shot", "at": 0, "gain": -3}])

c31 = C("three bowls roared")
S("three-bowls", c31, "streetN",
  [A("twice", -2.5, -18, 10, "bigHappy", clips=[("castUpBoth", P("roared", c31))]),
   A("otis", 3.5, -16, -20, "laugh", talk=False)],
  wide(0, -18, side=8, dist=25, h=7, ty=5, push=0.32, whip=9, shake=IMPACT(2)),
  vfx=[{"type": "embers", "count": 180, "box": [26, 12, 34], "centre": [0, 6, -20], "rise": 3.2},
       {"type": "flame", "pos": [-4.5, 2.5, -18], "size": 1.6, "light": 9},
       {"type": "flame", "pos": [4.5, 2.5, -24], "size": 1.6, "light": 9}],
  crowds=TOWN(25, cheer=0.6, mood="cheer", walk=0.4), sound="whoosh",
  sfx=[{"type": "pop_soft_in", "at": 0}, {"type": "riser_burst", "at": 0, "lead": 2.31, "gain": -3}, {"type": "fire", "dur": "shot", "at": 0, "gain": -2}])

c32 = C("Still dim")
S("crowd-chanted", c32, "plazaN",
  [A("twice", 0, 2, 180, "nervous", faces=[(P("iron iron", c32), "bigHappy")], clips=[("armsUp", P("iron", c32))]),
   A("vance", -3.8, 5.5, 165, "laugh", clips=[("armsUp", P("chanted", c32))], talk=False),
   A("bram", 3.8, 5.5, 195, "bigHappy", clips=[("armsUp", P("chanted", c32))], talk=False)],
  wide(0, 1, side=-7, dist=23, h=6.5, ty=5.2, push=0.30, whip=-9),
  vfx=[{"type": "embers", "count": 160, "box": [22, 10, 22], "centre": [0, 5, 0], "rise": 2.8}],
  crowds=PLAZA_CROWD(27, "cheer", cheer=0.8), sound="whoosh",
  sfx=[{"type": "transition", "at": 0}, {"type": "whoosh_air", "at": 0}, {"type": "crowd_cheer", "dur": "shot", "at": 0, "gain": 0}])

c33 = C("Snuff strike")
S("snuff-strike", c33, "plazaN",
  [A("twice", 0, 2, 180, "smug", faces=[(P("step back", c33), "bigHappy")], clips=[("pointUp", P("strike", c33))])],
  med(0, 2, side=3.4, dist=12, ty=4.2, push=0.28),
  vfx=[{"type": "embers", "count": 120, "box": [16, 8, 16], "centre": [0, 4, 0], "rise": 2.8}],
  crowds=PLAZA_CROWD(28, "cheer", cheer=0.6),
  sfx=[{"type": "pop_b", "word": P("Snuff", c33)}, {"type": "click", "word": P("strike", c33)}])

c34 = C("Torch after torch")
S("torch-woke", c34, "streetN",
  [A("twice", 1.5, -10, 350, "bigHappy", clips=[("walk", -1000)], to=[1.5, -24]),
   A("otis", -2.5, -12, 10, "laugh", clips=[("armsUp", P("woke", c34))], talk=False)],
  track([0, 4.4, -12], [6.5, 5.2, 2], [0, 0, -10]),
  vfx=[{"type": "embers", "count": 220, "box": [26, 12, 42], "centre": [0, 6, -20], "rise": 3.0}],
  crowds=TOWN(30, cheer=0.7, mood="cheer", walk=0.6),
  sfx=[{"type": "transition", "at": 0}, {"type": "pop_c", "word": P("woke", c34)}, {"type": "fire", "dur": "shot", "at": 0, "gain": -2}])

c35 = C("Grandpa raised")
S("grandpa-raised", c35, "plazaN",
  [A("grandpa", -2.2, 3.5, 10, "bigHappy", clips=[("armsUp", P("raised", c35))]),
   A("twice", 2.2, 4.2, -15, "dotSmile", talk=False)],
  med(-1, 3.5, side=3.4, dist=12, ty=4.3, push=0.26),
  vfx=[{"type": "embers", "count": 140, "box": [18, 9, 18], "centre": [0, 5, 0], "rise": 2.6}],
  crowds=PLAZA_CROWD(32, "cheer", cheer=0.7), sound="hit",
  sfx=[{"type": "camera_shutter", "at": 0}, {"type": "fire", "dur": "shot", "at": 0, "gain": -4}])

c36 = C("Nora stepped out")
S("nora-silent", c36, "plazaN",
  [A("nora", 2.4, 4.2, None, "dotSmile", faces=[(P("silent", c36), "happyArcs")], clips=[("walk", c36)], to=[1.2, 1.5]),
   A("grandpa", -2.2, 3.5, 20, "happyArcs", talk=False)],
  med(1.2, 3.0, side=-3.0, dist=11.5, ty=4.2, push=0.24),
  vfx=[{"type": "embers", "count": 140, "box": [18, 9, 18], "centre": [0, 5, 0], "rise": 2.6}],
  crowds=PLAZA_CROWD(33, "cheer", cheer=0.7))

# ================================================================ F. CODA (Warm Firelit Night Courtyard & Street)
S("coda-court", C("Now Solstice lanterns"), "courtN",
  [A("twice", -2.8, -4, 15, "bigHappy"),
   A("nora", 2.8, -4.5, -15, "happyArcs", talk=False),
   A("grandpa", 0, -6.5, 0, "dotSmile", talk=False)],
  wide(0, -8, side=7.5, dist=27, h=8.5, ty=5.0, whip=9),
  vfx=[{"type": "embers", "count": 180, "box": [28, 12, 24], "centre": [0, 6, -8], "rise": 2.8},
       props(*(lantern_post(-6, -12, True) + lantern_post(6, -12, True) + MAILBOX(-9.5, -4, 20)))],
  crowds=[
      crowd([-14, -16, -3, -2], 24, "fire", 120, 0.5, 41, mood="cheer", walk=0.3),
      crowd([3, -16, 14, -2], 24, "water", -120, 0.5, 42, mood="cheer", walk=0.3),
  ],
  sound="whoosh", sfx=[{"type": "transition", "at": 0}, {"type": "whoosh_air", "at": 0}, {"type": "crowd_cheer", "dur": "shot", "at": 0, "gain": -2}])

c38 = C("They call me Twice")
S("call-me-twice", c38, "courtN",
  [A("twice", 0, -4, 5, "bigHappy", faces=[(P("saving the flame", c38), "laugh")])],
  close(0, -4, side=-1.5),
  vfx=[{"type": "embers", "count": 100, "box": [14, 8, 14], "centre": [0, 4, -4], "rise": 2.6}],
  sfx=[{"type": "pop_soft_in", "at": 0}])

c39 = C("Now hall candles")
S("hall-candles", c39, "streetN",
  [A("twice", 1.8, -8, 350, "happyArcs", clips=[("walk", -1000)], to=[1.8, -16]),
   A("nora", 4.2, -7, 350, "dotSmile", clips=[("walk", -1000)], to=[4.2, -15], talk=False),
   A("grandpa", -1.4, -7.5, 10, "happyArcs", clips=[("pointUp", P("burn low", c39))], talk=False)],
  cam([1.5, 4.2, -10], [6.8, 4.8, 4], push=0.28, drift=3.5, pan=[1.5, 4.2, -18]),
  vfx=[props(*(candle(0.4, 0.0, -11.5, 1.1, 0.28, True) + candle(1.2, 0.0, -12.0, 0.9, 0.24, True) + seven_stairs_bg(6.2, -15)))],
  crowds=TOWN(46, cheer=0.4, walk=0.55),
  sfx=[{"type": "transition", "at": 0}, {"type": "fire", "dur": "shot", "at": 0, "gain": -5}])

c40 = C("and we keep")
S("keep-breath", c40, "streetN",
  [A("twice", 1.8, -14, 345, "bigHappy", faces=[(P("keep our breath", c40), "laugh")]),
   A("nora", -1.2, -13, 20, "happyArcs", talk=False)],
  close(1.8, -14, side=1.6),
  vfx=[{"type": "embers", "count": 90, "box": [14, 8, 14], "centre": [1, 4, -14], "rise": 2.4}],
  crowds=TOWN(46, cheer=0.4, walk=0.45),
  sfx=[{"type": "fire", "dur": "shot", "at": 0, "gain": -5}])

for i, s in enumerate(shots):
    nxt = shots[i + 1]["cue"] if i + 1 < len(shots) else len(W) - 1
    if fr(nxt) - fr(s["cue"]) < 34 or nxt - s["cue"] < 2:
        continue
    for a in s["actors"]:
        if len(a["faces"]) == 1 and a["faces"][0]["v"] in PAIR:
            a["faces"].append({"word": s["cue"] + (nxt - s["cue"] + 1) // 2, "v": PAIR[a["faces"][0]["v"]]})
            if nxt - s["cue"] >= 6:
                a["faces"].append({"word": nxt - 1, "v": a["faces"][0]["v"]})

story = {
    "audio": "audio/never-blow-twice.wav",
    "names": ["Twice", "Nora", "Grandpa", "Solstice", "Otis", "Bram", "Mrs", "Vance"],
    "sfx": ["Whoosh", "Thock"],
    "endHoldFrames": 32,
    "shots": shots,
}
json.dump(story, open(os.path.join(HERE, "story.json"), "w", encoding="utf-8"), indent=1)
print(f"{len(shots)} shots -> story.json; mean shot {W[-1]['end'] / len(shots):.2f} s")
