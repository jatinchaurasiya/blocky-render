"""Writes story.json for 'Don't Count Stairs Aloud'. Run: .venv/bin/python projects/dont-count-stairs/make_story.py"""
import json, math, os, re
HERE = os.path.dirname(os.path.abspath(__file__))
W = json.load(open(os.path.join(HERE, "words.json"), encoding="utf-8"))["words"]
fr = lambda i: round(W[i]["t"] * 30)
TOKS = [re.sub(r"[^a-z0-9]", "", w["w"].lower()) for w in W]
LAST = [0]
def C(phrase):
    seq = [re.sub(r"[^a-z0-9]", "", t.lower()) for t in phrase.split()]
    for i in range(LAST[0], len(TOKS) - len(seq) + 1):
        if TOKS[i:i+len(seq)] == seq:
            LAST[0] = i; return i
    raise ValueError("phrase not found after %d: %s" % (LAST[0], phrase))

BLUE_SKY = {"top": "#4f86d8", "horizon": "#b4d2f4", "gradientHeight": 0.5, "haze": "#e2edf9", "hazeHeight": 0.06, "cloudLight": "#ffffff", "cloudDark": "#aebcd8", "cloudCover": 0.36, "cloudScale": 1.3, "cloudSeed": 5}
WARM_POST = {"toneMapping": "none", "exposure": 1.0, "bloom": {"strength": 0.3, "radius": 0.6, "threshold": 0.95}, "ao": {"radius": 1.2, "intensity": 1.0}, "grade": {"saturation": 1.12, "contrast": 1.02, "lift": [0, 0, 0], "gain": [1.10, 1.01, 0.88], "gamma": 1, "vignette": 0}}  # channel warm grade (locked 2026-12-19)
FOG = {"sky": BLUE_SKY, "fog": {"color": "#cfdcf2", "density": 0.0028}, "post": WARM_POST,
       "lights": {"hemi": {"sky": "#dfe6ff", "ground": "#9a948c", "intensity": 0.95}, "key": {"color": "#fff0d8", "intensity": 3.2, "from": [0.55, 0.62, 0.6], "shadow": True}}}
FOG_STREET = {"sky": BLUE_SKY, "fog": {"color": "#c4d2ec", "density": 0.0028}}
LATE_POST = {"toneMapping": "none", "exposure": 0.82, "bloom": {"strength": 0.25, "radius": 0.6, "threshold": 0.95}, "ao": {"radius": 1.2, "intensity": 1.0}, "grade": {"saturation": 1.05, "contrast": 1.0, "lift": [0, 0, 0], "gain": [1.03, 0.99, 0.94], "gamma": 1, "vignette": 0}}
LATE = {"lights": {"hemi": {"sky": "#e8cdb8", "ground": "#8a6a58", "intensity": 0.8}, "key": {"color": "#ffe2c0", "intensity": 2.3, "from": [0.5, 0.42, 0.7], "shadow": True}}, "post": LATE_POST}
KITCH_L = {"lights": {"hemi": {"sky": "#e6ddd2", "ground": "#8a7a6a", "intensity": 1.55}, "key": {"color": "#ffe6c0", "intensity": 2.5, "from": [-0.55, 0.6, 0.6], "shadow": True}}}
SIGN_AWAY = {"sign": {"x": -9.55, "y": -80, "z": -18, "w": 4, "h": 7, "panel": "#786a92", "trim": "#847690", "glyph": "#8f8068", "yaw": 0}}
SCENES = {
    "aerial":  dict(set="aerialKingdoms", look="DAY_SUN", lookOverrides={"sky": BLUE_SKY}, shadow={"focus": [0, 0, -400], "extent": 700}),
    "street":  dict(set="fireStreet", setParams={"bowls": None, "flames": False}, look="DAY_SUN", lookOverrides=FOG_STREET, shadow={"focus": [0, 0, -8], "extent": 44}),
    "water":   dict(set="waterStreet", look="DAY_SUN", lookOverrides=FOG, shadow={"focus": [4, 0, -12], "extent": 50}),
    "kitchen": dict(set="kitchen", setParams={"chairs": [], "table": None}, look="INTERIOR_NEUTRAL", lookOverrides=KITCH_L, shadow={"focus": [-4, 3, -3], "extent": 26}),
    "stairs":  dict(set="tabletPlaza", setParams=SIGN_AWAY, look="DAY_COOL", lookOverrides=FOG, shadow={"focus": [0, 6, -8], "extent": 42}),
    "stairsR": dict(set="tabletPlaza", setParams=SIGN_AWAY, look="RAIN_OVERCAST", shadow={"focus": [0, 6, -8], "extent": 42}),
    "court":   dict(set="fireCourtyard", look="DAY_SUN", lookOverrides=LATE, shadow={"focus": [0, 0, -8], "extent": 50}),
}

def A(ch, x, z, yaw=0, face="neutralTalk", faces=(), clips=(), **kw):
    a = {"character": ch, "pos": [x, z], **({} if yaw is None else {"yaw": yaw}), "faces": [{"f": 0, "v": face}] + [{"word": w, "v": v} for w, v in faces]}
    if clips: a["clips"] = [({"clip": c, "word": w} if isinstance(w, int) and w >= 0 else {"clip": c, "at": -w - 1000}) for c, w in clips]
    a.update(kw); return a
TALKERS = {"neutralTalk", "bigHappy", "smug", "angryTalk", "dotSmile", "worried", "deadpan", "happyArcs", "angryFrown", "nervous", "laugh", "eyesClosedTalk"}
PAIR = {"neutralTalk": "eyesClosedTalk", "bigHappy": "laugh", "laugh": "bigHappy", "worried": "nervous", "nervous": "worried", "blank": "worried", "deadpan": "blank", "smug": "happyArcs",
        "dotSmile": "happyArcs", "happyArcs": "dotSmile", "angryFrown": "angryTalk", "angryTalk": "angryFrown", "hollowShock": "blank", "scream": "hollowShock", "grittedAngry": "angryTalk", "disgust": "deadpan"}
HELD = lambda clip: (clip, -990)
shots = []
def cam(target, frm, push=0.2, whip=None, shake=None, fov=47, rise=0, pan=None, to=None):
    t = list(target); p0 = list(frm)
    near = math.dist(p0, t) < 9.5
    p1 = list(to) if to else [p0[i] + (t[i] - p0[i]) * (min(push, 0.05) if near else push * 1.3) for i in range(3)]; p1[1] += rise
    if not to: p1[0] += 0.9 * (1 if p0[0] >= t[0] else -1) * (-1 if len(shots) % 2 else 1)
    keys = []
    if whip: keys += [{"f": -1, "pos": p0, "target": [t[0] + whip, t[1], t[2]]}, {"f": 4, "pos": p0, "target": t, "ease": "easeOutCubic"}]
    else: keys += [{"u": 0, "pos": p0, "target": t}]
    t1 = pan if pan else t
    keys += [{"u": 1, "pos": p1, "target": t1, "ease": "linear"}]
    c = {"fov": fov, "keys": keys}
    if shake: c["shake"] = shake
    return c
def med(x, z, side=3.0, dist=11.5, h=4.4, ty=3.9, **kw): return cam([x, ty, z], [x + side, h, z + dist], **kw)
def close(x, z, side=1.6, dist=8.0, h=4.8, ty=4.7, **kw): return cam([x, ty, z], [x + side, h, z + dist], **kw)
def wide(x, z, side=7, dist=30, h=8, ty=5, **kw): return cam([x, ty, z], [x + side, h, z + dist], **kw)
def track(target, frm, delta, shake=None):
    t1 = [target[i] + delta[i] for i in range(3)]; p1 = [frm[i] + delta[i] for i in range(3)]
    c = {"fov": 47, "keys": [{"u": 0, "pos": list(frm), "target": list(target)}, {"u": 1, "pos": p1, "target": t1, "ease": "linear"}]}
    if shake: c["shake"] = shake
    return c
IMPACT = lambda f=0: [{"f0": f, "f1": f + 10, "ampDeg": [0.5, 0.5], "mode": "alt", "decay": 0.75}]
def props(*items): return {"type": "props", "items": [dict(i) for i in items]}
def crowd(area, n, pal="fire", facing=0, cheer=0.0, seed=1, **kw): return {"palette": pal, "count": n, "area": list(area), "facing": facing, "cheer": cheer, "seed": seed, **kw}
def TOWN(seed=1, cheer=0.0, mood="calm", walk=0.4):
    w = dict(mood=mood, walk=walk, walkDir=0, bothWays=True)
    return [crowd([-8, -70, 12, -14], 30, "fire", 0, cheer, seed, **w), crowd([-8, -70, 12, -14], 22, "water", 0, cheer, seed + 7, **w),
            crowd([-8, -140, 14, -74], 24, "water", 0, cheer, seed + 3, **w)]
def PLAZA_CROWD(seed=1, mood="worried", cheer=0.0, walk=0.0):
    return [crowd([-17, -2, -7.5, 9], 26, "fire", 115, cheer, seed, mood=mood, walk=walk),
            crowd([7.5, -2, 17, 9], 26, "water", -115, cheer, seed + 4, mood=mood, walk=walk),
            crowd([-17, -12, -8, -3], 12, "water", 115, cheer, seed + 8, mood=mood, walk=0.0)]
def stall(x, z, col, rot=0):
    return [dict(shape="box", pos=[x, 1.3, z], size=[4.2, 2.6, 2.2], color="#7a5a3c", rotY=rot), dict(shape="box", pos=[x, 2.75, z], size=[4.4, 0.3, 2.4], color="#c9a878", rotY=rot),
            dict(shape="box", pos=[x - 2, 3.6, z - 1], size=[0.25, 7.2, 0.25], color="#5a4030"), dict(shape="box", pos=[x + 2, 3.6, z - 1], size=[0.25, 7.2, 0.25], color="#5a4030"),
            dict(shape="box", pos=[x, 7.3, z - 0.2], size=[5.2, 0.35, 3.4], color=col, rotX=14, rotY=rot), dict(shape="box", pos=[x - 1, 3.2, z], size=[0.9, 0.7, 0.9], color="#d84a3a")]
def barrel(x, z): return [dict(shape="cyl", pos=[x, 0.9, z], size=[0.75, 1.8], color="#6a4a30"), dict(shape="cyl", pos=[x, 1.5, z], size=[0.78, 0.14], color="#2a2420")]
def banner(x, z, col): return [dict(shape="cyl", pos=[x, 5, z], size=[0.14, 10], color="#4a3a30"), dict(shape="box", pos=[x + 0.9, 8.2, z], size=[1.7, 3.2, 0.08], color=col)]
def MAILBOX(x, z, yaw=0):  # channel signature prop (locked 2026-12-19): mustard mailbox in every street/plaza
    sx, cz = math.sin(math.radians(yaw)), math.cos(math.radians(yaw))
    return [dict(shape="box", pos=[x, 0.7, z], size=[0.35, 1.4, 0.35], color="#5a4030", rotY=yaw), dict(shape="box", pos=[x, 2.0, z], size=[2.2, 1.5, 1.4], color="#d9a441", rotY=yaw),
            dict(shape="box", pos=[x + sx * 0.72, 2.0, z + cz * 0.72], size=[0.12, 1.2, 1.1], color="#b9832e", rotY=yaw + 90), dict(shape="box", pos=[x - sx * 0.9, 3.0, z - cz * 0.9], size=[0.9, 0.16, 0.16], color="#c8382c", rotY=yaw)]
STREET_DRESS = stall(-6.6, -38, "#c8382c", 8) + stall(7.5, -46, "#2f8f83", -10) + barrel(-8.4, -3) + barrel(9, -15) + banner(-8.8, -12, "#c8382c") + banner(11, -24, "#e8b83a") + MAILBOX(-8.6, -18)
PLAZA_DRESS = barrel(-8, -18) + barrel(8.5, -20) + banner(-13.5, -20, "#e8b83a") + banner(13.5, -20, "#c8382c")
KITCHEN_DRESS = [dict(shape="box", pos=[-10.5, 3.2, -10], size=[5, 6.4, 1.4], color="#8a5a3a"), dict(shape="box", pos=[3, 1.6, -9.8], size=[3.4, 3.2, 2], color="#3a3a40"),
                 dict(shape="cyl", pos=[2.4, 3.55, -9.8], size=[0.6, 0.7], color="#b0b4ba"), dict(shape="box", pos=[-3, 7.2, -10.8], size=[2.6, 2, 0.15], color="#e8d8a8"),
                 dict(shape="box", pos=[-2, 0.03, -4], size=[11, 0.06, 7], color="#9a3a34"), dict(shape="box", pos=[-2, 0.045, -4], size=[9.6, 0.06, 5.6], color="#c8a46a")]
DRESS = {"street": STREET_DRESS, "water": STREET_DRESS, "stairs": PLAZA_DRESS, "stairsR": PLAZA_DRESS, "kitchen": KITCHEN_DRESS}
RAIN = lambda n=2400, c=(0, 13, -14): {"type": "rain", "count": int(n * 0.3), "box": [46, 30, 36], "centre": list(c)}
MUD = lambda x=0, z=5, w=15, d=8: {"type": "water", "pos": [x, 0.05, z], "size": [w, d], "deep": "#4a3a26", "light": "#7a6a4c", "line": "#a89068", "lineAmount": 0.15, "foam": 0.05}
def S(id, cue, scene, actors, camera, vfx=(), crowds=(), sound=None, sfx=(), dress=True, **over):
    if scene in ("stairs", "stairsR"):  # faces to camera on the Bell Stairs (no backs filling the frame)
        for a in actors:
            if a.get("yaw") is not None and 150 <= a["yaw"] <= 210: a["yaw"] -= 180
    vfx = list(vfx) + ([props(*DRESS[scene])] if scene in DRESS and dress else [])
    for i, a in enumerate(actors):
        if a.get('talk') is False: del a['talk']
        elif 'talk' not in a and i == 0 and a['faces'][0]['v'] in TALKERS: a['talk'] = True
    s = {"id": f"{len(shots) + 1:02d}_{id}", "cue": cue, **json.loads(json.dumps(SCENES[scene])), "actors": actors, "camera": camera}
    if vfx: s["vfx"] = list(vfx)
    if crowds: s["crowds"] = list(crowds)
    if sound: s["sound"] = sound
    if sfx: s["sfx"] = list(sfx)
    for k, v in over.items():
        if isinstance(v, dict) and isinstance(s.get(k), dict): s[k] = {**s[k], **v}
        else: s[k] = v
    shots.append(s); return s

# ---- Bell Stairs geometry (tabletPlaza): 16 big steps to a bell platform against the wall
def step_top(i): return (i + 1) * 0.8
def step_z(i): return 2 - i * 1.5
def stairs_props(missing=0, grown=0, warm_bottom=False):
    it = []
    for i in range(16):
        if i < missing: continue
        col = "#b3a58e" if (warm_bottom and i == missing) else ("#8f9299" if i % 2 else "#7e828a")
        it.append(dict(shape="box", pos=[0, step_top(i) / 2, step_z(i)], size=[11, step_top(i), 1.5], color=col))
    for g in range(1, grown + 1):
        lv = missing - g
        it.append(dict(shape="box", pos=[0, step_top(lv) / 2, step_z(lv)], size=[11, step_top(lv), 1.5], color="#c2b096"))
    it.append(dict(shape="box", pos=[0, 6.4, -24], size=[13, 12.8, 5], color="#84888f"))          # platform
    it.append(dict(shape="box", pos=[-3.2, 15.3, -24.5], size=[0.5, 5, 0.5], color="#5a4030"))   # bell frame
    it.append(dict(shape="box", pos=[3.2, 15.3, -24.5], size=[0.5, 5, 0.5], color="#5a4030"))
    it.append(dict(shape="box", pos=[0, 17.9, -24.5], size=[7.4, 0.5, 0.5], color="#5a4030"))
    it.append(dict(shape="cyl", pos=[0, 16.1, -24.5], size=[1.7, 2.6], color="#c9a13a", glow=0.25))  # bell
    if missing:
        for k, (dx, dz, ry) in enumerate([(-4, 4.5, 20), (-1.5, 5.5, -15), (2, 4, 35), (4.5, 6, -25), (0.5, 7, 10), (-3.5, 7.5, -30)]):
            it.append(dict(shape="box", pos=[dx, 0.35, dz], size=[1.6, 0.7, 1.1], color="#7e828a", rotY=ry, rotZ=(k % 3 - 1) * 8))
    return it
def stairs_vfx(missing=0, grown=0, warm=False): return [props(*stairs_props(missing, grown, warm))]
TOPY = 12.8
def small_steps(x, z, n=4, yaw=0):
    it = []
    for i in range(n):
        it.append(dict(shape="box", pos=[x + (i * 0.9 if yaw else 0), (i + 1) * 0.35, z - i * 0.9] if not yaw else [x + i * 0.9, (i + 1) * 0.35, z], size=[3.2, (i + 1) * 0.7, 0.95], color="#9a8d76" if i % 2 else "#8a7d68"))
    return it
LADDER = [dict(shape="box", pos=[-3.4, 4.2, -1], size=[0.25, 10, 0.25], color="#7a5632", rotX=-38), dict(shape="box", pos=[-1.6, 4.2, -1], size=[0.25, 10, 0.25], color="#7a5632", rotX=-38)] + \
         [dict(shape="box", pos=[-2.5, 1.2 + k * 1.05, -1 - k * 0.82], size=[2.1, 0.18, 0.3], color="#8a6a42", rotX=-38) for k in range(7)]
FLOWERS = [dict(shape="box", pos=[5.5 + (k % 3) * 1.3, 0.5, 3.5 + (k // 3) * 1.2], size=[0.9, 1, 0.9], color=c) for k, c in enumerate(["#d84a6a", "#e8b83a", "#c8382c", "#e8e2d4", "#d84a6a", "#e8b83a"])]

POP = lambda t, at_=0: {"type": t, "word": at_, "gain": -2}
# ================================================================ A. the law
S("world", C("In this world"), "street", [], wide(0, -14, side=8, dist=34, h=11, ty=5, push=0.22, whip=9), crowds=TOWN(1), sound="whoosh",
  sfx=[{"type": "whoosh_air", "at": 0}])
S("world-stairs", C("stairs listen"), "stairs", [A("seven", 0, 4.5, 10, "deadpan")],
  wide(0, 0, side=7, dist=30, h=8, ty=6, push=0.22), vfx=stairs_vfx(0, 0), crowds=PLAZA_CROWD(1, "calm", walk=0.3),
  sfx=[{"type": "transition", "at": 0}])
S("kitchen-count", C("You see"), "kitchen", [A("seven", -4, -3, 15, "neutralTalk", clips=[("pointUp", C("finish counting"))])],
  cam([-4, 4.2, -3], [0, 4.6, 8], push=0.2), vfx=[props(*small_steps(-1, -8, 4))],
  sfx=[{"type": "transition", "at": 0}])
S("home13", C("12 home yesterday"), "kitchen", [A("seven", -4, -3, 15, "smug", faces=[(C("13 today"), "deadpan")], look=[0.03, -0.03])],
  close(-4, -3, side=-1.6, dist=8.2, push=0.06), vfx=[props(*small_steps(-1, -8, 5))])
S("rule", C("One rule"), "stairs", [A("seven", 0, 2, 5, "angryTalk", clips=[("pointUp", C("finish counting"))], look=[0, -0.05])],
  med(0, 2, side=3, ty=4.3, dist=15, push=0.18, whip=9), vfx=stairs_vfx(0, 0, warm=True), dress=False, sound="whoosh",
  sfx=[{"type": "transition", "at": 0}, {"type": "click", "at": 0}])
S("why-bottom", C("But why the bottom"), "stairs", [A("seven", 0, 4.5, 180, "worried", look=[0, -0.05])],
  cam([0, 3.2, 0], [5, 4.2, 17], push=0.18, rise=1.2, pan=[0, 10, -18]), vfx=stairs_vfx(0, 0, warm=True), crowds=PLAZA_CROWD(3, "calm", walk=0.2))
# ================================================================ B. narrator + Mara + Grandma
S("me", C("And me"), "street", [A("seven", 0, -6, 10, "deadpan", faces=[(C("8 swims away"), "blank")])],
  med(0, -6, side=-3, push=0.22, whip=-9), crowds=TOWN(5), sound="whoosh",
  sfx=[{"type": "transition", "at": 0}, {"type": "whoosh_air", "at": 0}])
S("mara-counts", C("Mara counts to 99"), "stairs", [A("mara", -1.5, step_z(2), 180, "bigHappy", clips=[("pointUp", C("counts to 99"))], y=step_top(2)), A("seven", 2.5, 4.5, 180, "blank", look=[0, -0.05], talk=False)],
  wide(0, -2, side=5, dist=20, h=6, ty=5.5, push=0.2), vfx=stairs_vfx(0, 0))
S("seven-name", C("calls me Seven"), "stairs", [A("mara", -1.5, step_z(2), 180, "laugh", faces=[(C("now everyone does"), "smug")], y=step_top(2)), A("seven", 2.5, 4.5, 180, "hollowShock", talk=False)],
  med(-1.5, step_z(2), side=2.5, dist=13.5, h=step_top(2) + 5.2, ty=step_top(2) + 4.3, push=0.2), vfx=stairs_vfx(0, 0))
G = C("Grandma says one thing"); GF = C("Finish small"); SL = C("Stairs listen")
S("grandma", G, "kitchen", [A("grandma", -4, -4, 55, "dotSmile", faces=[(GF, "eyesClosedTalk")], clips=[("pointUp", G)])],
  cam([-4, 4.6, -4], [2, 4.7, 6], push=0.22), sfx=[{"type": "transition", "at": 0}])
S("stairs-listen", SL, "kitchen", [A("grandma", -4, -4, 55, "neutralTalk", faces=[(SL + 2, "happyArcs")], clips=[HELD("pointUp")])],
  close(-4, -4, side=-1.6, dist=8.2, push=0.08))
# ================================================================ C. turn + failures
S("festival", C("Then came Festival"), "street", [A("seven", 0, -6, 10, "worried", look=[0, -0.03])],
  wide(0, -14, side=8, dist=32, h=9, ty=5, push=0.22, whip=10), vfx=[RAIN(1500, (0, 13, -14))], crowds=TOWN(9, mood="worried", walk=0.6),
  sound="whoosh", sfx=[{"type": "rain_light", "dur": "shot", "at": 0, "gain": -4}, {"type": "riser_fear", "at": 0, "lead": 7.15, "gain": -6}])
S("rain-took", C("rain took 7 bottom"), "stairsR", [A("seven", 0, 6, 180, "hollowShock")],
  cam([0, 2.8, -2], [3, 3.4, 10], push=0.16), vfx=stairs_vfx(4, 0) + [MUD(0, 5, 16, 9), RAIN(900, (0, 13, -12))], crowds=PLAZA_CROWD(12, "worried"),
  sfx=[{"type": "transition", "at": 0}, {"type": "splash", "at": 0, "gain": -3}])
S("waited-top", C("waited up top"), "stairsR", [A("grandma", -2.4, -23, 180, "worried", look=[0, 0.05], y=TOPY), A("mara", 2.2, -23, 190, "nervous", look=[0, 0.05], y=TOPY, talk=False)],
  cam([0, TOPY + 4.2, -20], [4, TOPY + 3.4, -4], push=0.14), vfx=stairs_vfx(4, 0) + [RAIN(700, (0, 14, -14))], crowds=PLAZA_CROWD(13, "worried"),
  sfx=[{"type": "drip", "at": 8}])
S("tom-jump", C("Tom jumped"), "stairsR", [A("tom", -1, 8, None, "angryTalk", clips=[("runLeaning", -1000)], to=[-1, 0.5])],
  track([-1, 4.0, 5], [2.5, 4.4, 15], [0, 0, -7]), vfx=stairs_vfx(4, 0) + [RAIN(600, (0, 13, -8))], crowds=PLAZA_CROWD(14, "worried"),
  sfx=[{"type": "whoosh_quick", "at": 0}])
S("thud", C("Thud"), "stairsR", [A("tom", -1, 2.5, 190, "blank", faces=[(C("Thud") + 1, "hollowShock")])],
  cam([-1, 3.4, 2.5], [1.5, 2.6, 10], push=0.08, shake=IMPACT(2)), vfx=stairs_vfx(4, 0) + [MUD(-1, 2.5, 8, 5), RAIN(500, (0, 12, -6))],
  sound="hit", sfx=[{"type": "splash", "at": 1}])
S("ben-ladder", C("Ben's ladder slid"), "stairsR", [A("ben", 2.5, 4, 200, "scream", clips=[("armsUp", C("Ben's ladder"))])],
  cam([1.5, 4.0, 2], [4.5, 3.4, 12], push=0.14, shake=IMPACT(3)), vfx=stairs_vfx(4, 0) + [props(*FLOWERS), MUD(2.5, 4, 8, 5), RAIN(500, (0, 12, -8))],
  crowds=PLAZA_CROWD(16, "worried"), sound="hit", sfx=[{"type": "pop_c", "at": 2}])
PK = C("Mrs Pike counted"); PC = C("counted to 60"); PL = C("lost it"); PR = C("restarted")
S("pike-counts", PK, "stairsR", [A("pike", 0, 6.5, 180, "neutralTalk", faces=[(PL, "nervous"), (PR, "worried")], clips=[("pointUp", PC)], look=[0, -0.05])],
  med(0, 6.5, side=-3, push=0.2), vfx=stairs_vfx(4, 0) + [RAIN(500, (0, 13, -8))], crowds=PLAZA_CROWD(17, "worried"),
  sfx=[{"type": "clock_tick", "dur": "shot", "at": 0, "gain": -8}])
S("no-finish", C("No finish"), "stairsR", [A("seven", 0, 7, 180, "blank", look=[0, -0.05])],
  cam([0, 4.4, 4], [2, 3.6, 13], push=0.05), vfx=stairs_vfx(4, 0), crowds=PLAZA_CROWD(18, "stunned"))
S("no-step", C("No step grew"), "stairsR", [A("seven", 0, 7, 180, "deadpan", faces=[(C("step grew") + 1, "blank")])],
  cam([0, 3.2, -2], [1.8, 3.0, 6], push=0.1), vfx=stairs_vfx(4, 0), crowds=PLAZA_CROWD(18, "stunned"))
# ================================================================ D. reframe
TU = C("That's when I understood")
S("understood", TU, "stairsR", [A("seven", 0, 6.5, 180, "hollowShock")],
  close(0, 6.5, dist=8.0, push=0.06), vfx=stairs_vfx(4, 0), crowds=PLAZA_CROWD(20, "stunned"),
  sfx=[{"type": "pop_soft_in", "word": TU, "gain": -2}, {"type": "click", "word": TU, "gain": -2}])
S("quote-again", C("Finish small love Stairs"), "stairsR", [A("seven", 0, 6.5, 175, "dotSmile", faces=[(C("Stairs listen for the end"), "neutralTalk")])],
  med(0, 6.5, side=-3, push=0.22, whip=8), vfx=stairs_vfx(4, 0), crowds=PLAZA_CROWD(20, "stunned"), sound="whoosh",
  sfx=[{"type": "riser", "at": 0, "lead": 1.84, "gain": -4}])
S("never-up", C("Stairs grow down"), "stairsR", [], cam([0, 3, 2], [7, 3.5, 16], push=0.12, pan=[0, 12, -18]),
  vfx=stairs_vfx(4, 0) + [MUD(0, 5, 16, 9)], crowds=PLAZA_CROWD(21, "stunned"), sound="hit",
  sfx=[{"type": "bell_pop", "at": 0}])
BD = C("a finished count builds")
S("built-down", BD, "stairsR", [A("seven", 0, 6.5, 180, "neutralTalk", faces=[(BD + 4, "smug")], clips=[("pointUp", BD + 3)])],
  med(0, 6.5, side=3, push=0.2), vfx=stairs_vfx(4, 0), crowds=PLAZA_CROWD(22, "worried", walk=0.15),
  sfx=[{"type": "pop_soft_in", "at": 0}])
# ================================================================ E. act
IF = C("I finish at 7"); IF7 = C("at 7 fast")
S("i-finish", IF, "stairs", [A("seven", 0, 6.5, 180, "smug", faces=[(IF7, "bigHappy")], clips=[("pointUp", IF7)])],
  close(0, 6.5, side=-1.6, dist=7.8, push=0.05), vfx=stairs_vfx(4, 0), crowds=PLAZA_CROWD(23, "worried"))
UG = C("Under the gap")
S("under-gap", UG, "stairs", [A("seven", 0, 4.5, 180, "neutralTalk", clips=[("pointUp", C("One two three"))])],
  med(0, 4.5, side=3, dist=12, ty=4.0, push=0.2), vfx=stairs_vfx(4, 0) + [MUD(0, 5, 14, 8)], crowds=PLAZA_CROWD(24, "worried"),
  sfx=[{"type": "loading_anim", "dur": "shot", "at": 0, "gain": -7}])
S("thock1", C("Thock"), "stairs", [A("seven", 3.2, 4.5, 200, "blank", faces=[(C("Thock") + 1, "bigHappy")], look=[-0.04, 0.05])],
  cam([0, 3.4, -1], [-6, 4.5, 13], push=0.1, shake=IMPACT(2)), vfx=stairs_vfx(4, 1) + [MUD(0, 5, 14, 8)], crowds=PLAZA_CROWD(24, "worried"),
  sound="hit", sfx=[{"type": "pop_b", "at": 1}])
S("one-new", C("One step grew"), "stairs", [A("seven", 0, 4.2, None, "neutralTalk", clips=[("walk", -1000)], to=[0, -1.2])],
  track([0, 4.0, 2], [2.5, 4.2, 11], [0, 0, -4]), vfx=stairs_vfx(4, 1) + [MUD(0, 5, 14, 8)], crowds=PLAZA_CROWD(25, "worried"),
  sfx=[{"type": "pop_c", "at": 0}])
S("climbed-again", C("I climbed counted again"), "stairs", [A("seven", 0, step_z(3), 180, "neutralTalk", y=step_top(3))],
  med(0, step_z(3), side=-3, dist=11.5, h=step_top(3) + 4.4, ty=step_top(3) + 3.9, push=0.2), vfx=stairs_vfx(4, 1), crowds=PLAZA_CROWD(26, "worried"),
  sfx=[{"type": "loading_anim", "dur": "shot", "at": 0, "gain": -7}])
S("thock2", C("Thock"), "stairs", [A("seven", -2, step_z(3), 190, "blank", faces=[(C("Thock") + 1, "bigHappy")], y=step_top(3), talk=False)],
  cam([0, 3.2, -1.2], [2.5, 3.4, 5], push=0.1, shake=IMPACT(2)), vfx=stairs_vfx(4, 2), crowds=PLAZA_CROWD(26, "worried"),
  sound="hit", sfx=[{"type": "pop_soft", "at": 1}])
S("another-step", C("Another lower"), "stairs", [A("seven", 0, step_z(3), 180, "bigHappy", faces=[(C("lower") + 1, "laugh")], look=[0, 0.05], y=step_top(3))],
  med(0, step_z(3), side=2.5, dist=11, h=step_top(3) + 4.2, ty=step_top(3) + 3.9, push=0.18), vfx=stairs_vfx(4, 2), crowds=PLAZA_CROWD(27, "worried"))
S("still-short", C("Still short"), "stairs", [A("seven", 0, step_z(3), 180, "nervous", faces=[(C("crowd shouted"), "bigHappy")], clips=[("armsUp", C("crowd shouted"))], y=step_top(3)),
                                              A("pike", -3.5, 6.5, 180, "laugh", clips=[("armsUp", C("7 7 7"))], talk=False),
                                              A("folk1", 3.5, 6.5, 180, "laugh", talk=False)],
  wide(0, 2, side=5, dist=23, h=6.5, ty=6, push=0.25, whip=-9), vfx=stairs_vfx(4, 2) + [MUD(0, 5, 15, 9)], crowds=PLAZA_CROWD(29, "cheer", cheer=0.7),
  sound="whoosh", sfx=[{"type": "whoosh_air", "at": 0}, {"type": "crowd_cheer", "dur": "shot", "at": 0, "gain": 0}])
S("finished1", C("Finished Step down"), "stairs", [A("seven", 0, step_z(2), 180, "neutralTalk", faces=[(C("Step down"), "bigHappy")], y=step_top(2))],
  med(0, step_z(2), side=-3, dist=11.5, h=step_top(2) + 4.4, ty=step_top(2) + 3.9, push=0.2), vfx=stairs_vfx(4, 3), crowds=PLAZA_CROWD(30, "cheer", cheer=0.5),
  sfx=[{"type": "pop_soft_in", "at": 0}])
S("finished2", C("Finished again"), "stairs", [A("seven", 0, step_z(1), 180, "neutralTalk", faces=[(C("Ground") - 1, "bigHappy")], y=step_top(1))],
  med(0, step_z(1), side=3, dist=11.5, h=step_top(1) + 4.4, ty=step_top(1) + 3.9, push=0.2), vfx=stairs_vfx(4, 4), crowds=PLAZA_CROWD(31, "cheer", cheer=0.5),
  sfx=[{"type": "pop_b", "at": 0}])
S("ground", C("Ground"), "stairs", [A("seven", 0, 3.2, 185, "bigHappy", faces=[(C("Ground") + 1, "laugh")])],
  cam([0, 3.6, 3.2], [2, 3.0, 10], push=0.14), vfx=stairs_vfx(4, 4) + [MUD(0, 5, 15, 9)], crowds=PLAZA_CROWD(32, "cheer", cheer=0.6),
  sfx=[{"type": "riser_burst", "at": 0, "lead": 2.31, "gain": -3}])
S("bell", C("Grandma rang the bell"), "stairs", [A("grandma", -2.6, -24.5, 165, "bigHappy", clips=[("reachForward", C("rang the"))], y=TOPY), A("mara", 2.6, -24.5, 195, "laugh", clips=[("armsUp", C("bell"))], y=TOPY, talk=False)],
  cam([-1, TOPY + 4.4, -21], [3, TOPY + 4.6, -8], push=0.16), vfx=stairs_vfx(4, 4), crowds=PLAZA_CROWD(33, "cheer", cheer=0.8),
  sound="hit", sfx=[{"type": "camera_shutter", "at": 0}])
S("descend", C("Mara descended silent"), "stairs", [A("mara", -1.5, step_z(9), 175, "dotSmile", faces=[(C("silent behind"), "happyArcs")], y=step_top(9)), A("grandma", 1.2, step_z(7), 180, "happyArcs", y=step_top(7), talk=False)],
  wide(0, -4, side=6, dist=24, h=7, ty=6.5, push=0.2), vfx=stairs_vfx(4, 4), crowds=PLAZA_CROWD(34, "cheer", cheer=0.5))
S("silent-down", C("Nobody counted aloud"), "stairs", [A("seven", -2, 5, 175, "dotSmile"), A("pike", 2.5, 5, 185, "happyArcs", talk=False)],
  med(0, 5, side=0.5, dist=13, h=4.4, ty=4.0, push=0.2), vfx=stairs_vfx(0, 0) + [MUD(0, 5, 14, 8)], crowds=PLAZA_CROWD(35, "cheer", cheer=0.4, walk=0.25))
# ================================================================ F. coda
S("coda-court", C("Now Festival stairs"), "court", [A("seven", -3, -4, 10, "bigHappy"), A("pike", 3.5, -5, -15, "laugh", talk=False)],
  wide(0, -8, side=7, dist=30, h=9, ty=5, push=0.2, whip=9), crowds=[crowd([-14, -16, -3, -2], 24, "fire", 120, 0.5, 41, mood="cheer", walk=0.3), crowd([3, -16, 14, -2], 24, "water", -120, 0.5, 42, mood="cheer", walk=0.3)],
  sound="whoosh", sfx=[{"type": "transition", "at": 0}, {"type": "whoosh_air", "at": 0}, {"type": "crowd_cheer", "dur": "shot", "at": 0, "gain": -2}])
S("building-way", C("They call me Seven"), "court", [A("seven", 0, -4, 5, "bigHappy", faces=[(C("building the way"), "laugh")])],
  close(0, -4, dist=8.0, push=0.05), sfx=[{"type": "pop_soft_in", "at": 0}])
S("hall-stay", C("Now hall stairs stay"), "street", [A("seven", 2, -8, 350, "happyArcs", clips=[("walk", -1000)], to=[2, -16], talk=False),
                                              A("folk2", 4.5, -7, 350, "dotSmile", clips=[("walk", -1000)], to=[4.5, -15], talk=False),
                                              A("pike", -1, -7, 355, "happyArcs", clips=[("pointUp", C("stay 13"))], talk=False)],
  cam([2, 4.2, -10], [6.5, 4.6, 4], push=0.25, pan=[2, 4, -20]), vfx=[props(*small_steps(4.5, -14, 6))], crowds=TOWN(46, cheer=0.4, walk=0.6),
  lookOverrides=LATE, sfx=[{"type": "transition", "at": 0}])
S("leave-alone", C("leave them alone"), "street", [A("seven", 2, -14, 340, "bigHappy", faces=[(C("leave them alone") + 1, "laugh")]), A("pike", -1, -13, 20, "happyArcs", talk=False)],
  close(2, -14, side=1.6, dist=8.4, push=0.06), crowds=TOWN(46, cheer=0.4, walk=0.5), lookOverrides=LATE)


for i, s in enumerate(shots):
    nxt = shots[i + 1]["cue"] if i + 1 < len(shots) else len(W) - 1
    if fr(nxt) - fr(s["cue"]) < 34 or nxt - s["cue"] < 2: continue
    for a in s["actors"]:
        if len(a["faces"]) == 1 and a["faces"][0]["v"] in PAIR:
            a["faces"].append({"word": s["cue"] + (nxt - s["cue"] + 1) // 2, "v": PAIR[a["faces"][0]["v"]]})
            if nxt - s["cue"] >= 6: a["faces"].append({"word": nxt - 1, "v": a["faces"][0]["v"]})

story = {"audio": "audio/dont-count-stairs-short.wav", "names": ["Mara", "Seven", "Grandma", "Bell", "Festival", "Mrs", "Pike", "Tom", "Ben"],
         "sfx": ["Thud", "Thock"], "endHoldFrames": 32, "shots": shots}
json.dump(story, open(os.path.join(HERE, "story.json"), "w", encoding="utf-8"), indent=1)
print(f"{len(shots)} shots -> story.json; mean shot {W[-1]['end'] / len(shots):.2f} s")
