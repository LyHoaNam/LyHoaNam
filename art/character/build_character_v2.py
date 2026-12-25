"""Generator of the v2 developer character, modelled on docs/3d/character.png.

    python art/character/build_character_v2.py          # any Python with bpy 5.3, or
    blender --background --python art/character/build_character_v2.py

Writes art/character/developer-v2.blend and art/character/developer-v2-export.glb; then run
`node scripts/build-character.mjs` for the runtime asset. Coordinates are glTF axes.
"""
import os
import sys
from pathlib import Path

import bpy
import numpy as np
from mathutils import Matrix, Vector

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from sculpt import (arr, capsule, catmull, chain, ellipsoid, gradient, length, loft, polygonize,  # noqa: E402
                    rotation, rounded_box, smax, smin, tube, unit)

# Eye size (A small, B medium, C chosen, 'oval' = solid black ovals) and output folder, for comparing without touching the final files.
EYE_STYLE = os.environ.get('EYE_STYLE', 'C')
OUT = Path(os.environ.get('CHARACTER_OUT', HERE))
FINE = 1.0  # voxel multiplier, >1 while iterating

# ---------------------------------------------------------------- scene helpers

def to_blender(v):
    v = np.asarray(v, float)
    return np.stack([v[:, 0], -v[:, 2], v[:, 1]], -1)


def srgb(h):
    c = np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])
    return tuple(np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)) + (1,)


PALETTE = {
    'Skin': ('FFB283', .62, 0), 'Hair': ('736862', .86, 0), 'Brows': ('403633', .72, 0), 'Mouth': ('AE1B24', .7, 0), 'Tongue': ('E0434B', .6, 0),
    'Teeth': ('FFFDF8', .45, 0), 'Eye': ('0B0A0B', .22, 0), 'Catchlight': ('FFFFFF', .5, 0), 'Sclera': ('F8F0E9', .5, 0), 'Iris': ('FFFFFF', .9, 0), 'Lash': ('2B201D', .7, 0), 'Glasses': ('242427', .42, 0),
    'Shirt': ('F6F4FE', .82, 0), 'Trousers': ('3D3D42', .88, 0), 'Shoes': ('ECECEE', .7, 0), 'Chair': ('34343A', .85, 0),
    'Aluminium': ('C2BFC6', .38, .55), 'Screen': ('20232C', .45, 0), 'Keys': ('26272C', .6, 0),
    'Code blue': ('4F9BDC', .5, 0), 'Code green': ('6DB35A', .5, 0), 'Code gold': ('E9B44C', .5, 0), 'Code coral': ('E8794B', .5, 0),
}
GLOW = {'Skin': (.13, .026, .008)}
materials = {}


def material(name):
    if name not in materials:
        color, rough, metal = PALETTE[name]
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        bsdf = m.node_tree.nodes['Principled BSDF']
        bsdf.inputs['Base Color'].default_value = m.diffuse_color = srgb(color)
        bsdf.inputs['Roughness'].default_value = rough
        bsdf.inputs['Metallic'].default_value = metal
        if name in GLOW:  # stands in for light scattering inside the skin
            bsdf.inputs['Emission Color'].default_value = (*GLOW[name], 1)
            bsdf.inputs['Emission Strength'].default_value = 1
        materials[name] = m
    return materials[name]


def empty(name, parent=None, matrix=None):
    o = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(o)
    o.parent = parent
    if matrix is not None:
        o.matrix_local = matrix
    return o


def add(name, v, faces, mat, parent=None, normals=None, sub=0, origin=(0, 0, 0)):
    me = bpy.data.meshes.new(name)
    me.from_pydata(to_blender(np.asarray(v, float) - np.asarray(origin, float)).tolist(), [], [tuple(int(i) for i in f) for f in faces])
    me.polygons.foreach_set('use_smooth', np.ones(len(me.polygons), bool))
    me.materials.append(material(mat))
    me.update()
    if normals is not None:
        me.normals_split_custom_set_from_vertices(to_blender(normals).tolist())
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    o.parent = parent
    o.location = to_blender([origin])[0]
    if sub:
        m = o.modifiers.new('Soft', 'SUBSURF')
        m.levels = m.render_levels = sub
        apply(o)
    return o


def apply(o):
    bpy.ops.object.select_all(action='DESELECT')
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    for m in list(o.modifiers):
        if m.type != 'ARMATURE':
            bpy.ops.object.modifier_apply(modifier=m.name)
    o.select_set(False)


def sdf(name, f, low, high, step, mat, parent=None):
    v, faces, n = polygonize(f, low, high, step * FINE)
    return add(name, v, faces, mat, parent, n)


# ---------------------------------------------------------------- head
# Authored upright and facing +Z; HEAD_TURN turns and tilts it towards the visitor.

HEAD_PIVOT = np.array([0, .1, 0.])
HEAD_DROP = np.array([0, -.06, 0.])
HEAD_TURN = rotation(y=-25) @ rotation(z=-10) @ rotation(x=-7)


def in_head(p):
    """World point to head space."""
    return (np.asarray(p, float) - HEAD_PIVOT - HEAD_DROP) @ HEAD_TURN + HEAD_PIVOT


EYE = np.array([.325, 1.20])
MOUTH = np.array([.03, .77])  # centre of the straight upper edge


def face(p):
    """Skull, cheeks and jaw without openings; the reference for everything placed on the face."""
    d = ellipsoid(p, (0, 1.42, .02), (.86, .92, .99))
    d = smin(d, ellipsoid(p, (0, .91, .20), (.82, .65, .79)), .30)
    return d


def mouth_top(x):
    return MOUTH[1] + .32 * x * x


def mouth_shape(p, grow=0.0):
    """Signed distance (in X/Y) of the D-shaped smile."""
    x, y = p[:, 0] - MOUTH[0], p[:, 1]
    q = np.stack([x, y - .785], -1)
    r = np.array([.275, .265])
    k0, k1 = length(q / r), length(q / (r * r))
    bowl = k0 * (k0 - 1) / np.maximum(k1, 1e-6)
    return smax(bowl, y - mouth_top(x), .05) - grow


EAR_TURN = {s: rotation(y=s * 54, z=0) for s in (-1, 1)}
NECK_LOW = in_head((0, -.50, -.08))
NECK_HIGH = np.array([0, .62, .06])


def skin_head(p):
    d = face(p)
    # Nose: a soft bump that grows out of the face.
    nose = smin(ellipsoid(p, (0, .925, 1.045), (.148, .122, .19)), ellipsoid(p, (0, 1.08, .985), (.06, .17, .08)), .12)
    d = smin(d, nose, .10)
    d = smin(d, capsule(p, NECK_LOW, NECK_HIGH, .315, .33), .14)
    # Chest just under the open collar.
    w = (p - arr(HEAD_PIVOT)) @ arr(HEAD_TURN.T) + arr(HEAD_PIVOT + HEAD_DROP)
    chest = smax(torso(w) + .06, length(w - arr((0, -.18, .30))) - .24, .05)
    d = smin(d, chest, .08)
    for s in (-1, 1):
        c = arr((s * .97, 1.08, -.03))
        t = EAR_TURN[s]
        ear = ellipsoid(p, c, (.295, .315, .145), t)
        d = smin(d, ear, .07)
        hollow = ellipsoid(p, c + arr(t @ np.array([-s * .035, .005, .175])), (.15, .185, .10), t)
        d = smax(d, -hollow, .09)
    opening = smax(mouth_shape(p), .55 - p[:, 2], .02)
    deep = p[:, 2] - .0
    cavity = np.maximum(opening, -deep)
    return smax(d, -cavity, .055)


def face_z(x, y, f=face, offset=0.0):
    """Depth of the face surface seen from the front."""
    x, y = np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float))
    p = np.stack([x.ravel(), y.ravel(), np.full(x.size, 1.6)], -1).astype(np.float32)
    for _ in range(60):
        p[:, 2] -= np.clip(f(p) - offset, -.05, .05) * .9
    return p[:, 2].reshape(x.shape)


def grid(nu, nv):
    return [(j * nu + i, j * nu + i + 1, (j + 1) * nu + i + 1, (j + 1) * nu + i) for j in range(nv - 1) for i in range(nu - 1)]


def add_mouth(parent):
    # Dark bowl behind the opening, a tooth strip that runs past both corners, and a tongue.
    n, m = 40, 12
    x = np.linspace(-.36, .36, n)[None, :].repeat(m, 0) + MOUTH[0]
    y = np.linspace(.42, .92, m)[:, None].repeat(n, 1)
    inside = np.clip(-mouth_shape(np.stack([x.ravel(), y.ravel()], -1)).reshape(x.shape) / .13, 0, 1)
    z = face_z(x, y) - .07 - .13 * inside * (2 - inside)
    add('Mouth', np.stack([x, y, z], -1).reshape(-1, 3), grid(n, m), 'Mouth', parent)
    rows = [(.05, .075), (-.02, .058), (-.05, .055), (-.072, .058), (-.084, .068), (-.088, .085), (-.08, .12)]
    n = 33
    u = np.linspace(-.35, .35, n)
    v = []
    for dy, back in rows:
        yy = mouth_top(u) + dy * (1 - .25 * np.abs(u / .35) ** 3)
        v.append(np.stack([u + MOUTH[0], yy, face_z(u + MOUTH[0], yy) - back], -1))
    add('Teeth', np.concatenate(v), [f[::-1] for f in grid(n, len(rows))], 'Teeth', parent)
    cx, cy = MOUTH[0] + .01, .575
    cz = float(face_z(cx, cy)) - .165
    f = lambda p: smin(ellipsoid(p, (cx - .075, cy, cz), (.135, .085, .09)), ellipsoid(p, (cx + .075, cy, cz), (.135, .085, .09)), .03)
    sdf('Tongue', f, (cx - .25, cy - .15, cz - .12), (cx + .25, cy + .15, cz + .12), .016, 'Tongue', parent)


def surface_normal(p):
    return gradient(face, arr(p).reshape(-1, 3))[0]


# Half width, half height, lash half thickness, height of the centre on the face.
EYE_STYLES = {'A': (.080, .134, .011, 1.20), 'B': (.120, .176, .012, 1.20), 'C': (.135, .229, .014, 1.168)}
EYE_POWER = 2.3  # outline: 2 is an ellipse, more is squarer
LID_OPEN, LID_LOW, LID_SHUT = .74, -.88, -.36  # lid edges as a share of the half height


def paint(o, colors):
    layer = o.data.color_attributes.new('Shade', 'FLOAT_COLOR', 'POINT')
    layer.data.foreach_set('color', np.concatenate([colors, np.ones((len(colors), 1))], 1).astype(np.float32).ravel())
    o.data.color_attributes.active_color = layer


def add_sclera_eyes(parent, style):
    """A still white, a pupil node that slides, and lids closed by the shape key Blink. All in the tangent frame of the face."""
    a, b, lash, level = EYE_STYLES[style]
    linear = lambda h: np.array(srgb(h)[:3])
    turn = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]])
    outline = lambda u: b * np.clip(1 - np.abs(u / a) ** EYE_POWER, 0, 1) ** (1 / EYE_POWER)
    reach = lambda u, v: (np.abs(u / a) ** EYE_POWER + np.abs(v / b) ** EYE_POWER) ** (1 / EYE_POWER)
    for s, side in ((1, 'R'), (-1, 'L')):
        x, y = s * EYE[0], level + .07 * b
        c = np.array([x, y, float(face_z(x, y))])
        n = unit(np.asarray(surface_normal(c), float).ravel())
        ux = unit(np.cross([0, 1, 0], n))
        frame = np.stack([ux, np.cross(n, ux), n], -1)  # columns: right, up, out

        def on_face(u, v):
            """Face point under (u, v) in the frame, and its normal."""
            u, v = np.ravel(u), np.ravel(v)
            w = np.zeros(u.size)
            for _ in range(5):
                q = c + np.stack([u, v, w], -1) @ frame.T
                q[:, 2] = face_z(q[:, 0], q[:, 1])
                w = (q - c) @ n
            e = .004
            q = c + np.stack([u, v, w], -1) @ frame.T
            g = np.stack([face(q + e * d) - face(q - e * d) for d in np.eye(3)], -1)
            return np.stack([u, v, w], -1), unit(g) @ frame

        def disc(cu, cv, ru, rv, rings=8, count=40, power=2.):
            t, k = np.arange(count) * 2 * np.pi / count, np.linspace(0, 1, rings + 1)[1:, None]
            ex = lambda q: np.sign(q) * np.abs(q) ** (2 / power)
            u = np.concatenate([[cu], (cu + ru * k * ex(np.cos(t))).ravel()])
            v = np.concatenate([[cv], (cv + rv * k * ex(np.sin(t))).ravel()])
            f = [(0, 1 + i, 1 + (i + 1) % count) for i in range(count)]
            for j in range(rings - 1):
                f += [(1 + j * count + i, 1 + (j + 1) * count + i, 1 + (j + 1) * count + (i + 1) % count, 1 + j * count + (i + 1) % count) for i in range(count)]
            return u, v, f

        # White: a shallow shield whose edge sinks into the skin; shaded under the lid.
        u, v, f = disc(0, 0, a * 1.02, b * 1.02, 6, 40, EYE_POWER)
        p, _ = on_face(u, v)
        p[:, 2] += .006 - .012 * np.clip(reach(u, v), 0, 1.02) ** 8
        eye = add('Eye' + side, p, f, 'Sclera', parent)
        m = np.eye(4)
        m[:3, :3], m[:3, 3] = turn @ frame @ turn.T, turn @ c
        eye.matrix_local = Matrix(m.tolist())
        shade = ramp(v / b, .30, .80)[:, None]
        paint(eye, 1 - shade * np.array([.34, .42, .44]))

        # Iris, pupil and catchlights: one mesh, so gaze moves one node.
        ru, rv, cv = .70 * a, .94 * b, 0.
        parts, colors, faces, base = [], [], [], 0
        for du, dv, su, sv, lift, kind in ((0, 0, 1, 1, .016, 'iris'), (0, .02, .64, .62, .018, 'pupil'), (-.34, .36, .27, .20, .020, 'light')):
            u, v, f = disc(du * ru, cv + dv * rv, su * ru, sv * rv, 5 if kind == 'iris' else 1, 48 if kind != 'light' else 16)
            p, _ = on_face(u, v)
            if kind == 'iris':
                k = np.hypot(u / ru, (v - cv) / rv)
                p[:, 2] -= .008 * k ** 4
                low = ramp(-(v - cv) / rv, -.35, .85)[:, None]
                col = linear('2F1B14') * (1 - low) + linear('4F2F21') * low
                rim = ramp(k, .78, .95)[:, None]
                col = col * (1 - rim) + linear('241510') * rim
            p[:, 2] += lift
            if kind != 'iris':
                col = np.repeat(linear('0C0707' if kind == 'pupil' else 'FFFFFF')[None], len(u), 0)
            parts.append(p); colors.append(col)
            faces += [tuple(i + base for i in t) for t in f]
            base += len(u)
        pupil = add('Pupil' + side, np.concatenate(parts), faces, 'Iris', eye)
        paint(pupil, np.concatenate(colors))
        t = np.linspace(0, 2 * np.pi, 200)
        most_y = .045 * b

        def fits(du, dv):  # inside the white, or behind a lid
            u, v = ru * np.cos(t) + du, rv * np.sin(t) + cv + dv
            edge = outline(np.clip(u, -a, a))
            return np.all((reach(u, v) < 1) & (np.abs(u) < a) | (np.abs(v) < b) & (np.abs(u) < .9 * a) & ((v > LID_OPEN * edge) | (v < LID_LOW * edge)))

        most_x = max([d for d in np.linspace(0, .18 * a, 60) if fits(d, 0) and fits(d * .7, -.7 * most_y)], default=0)
        pupil['gaze'] = [round(float(most_x), 4), round(float(most_y), 4), 0.0]
        print('gaze', side, list(pupil['gaze']))

        # Lids: the upper one hangs at LID_OPEN; a lower one, just over the rim while open, rises to meet it.
        cols, rows = 25, 10
        uu = a * 1.02 * np.sin(np.linspace(-np.pi / 2, np.pi / 2, cols))
        top = outline(uu / 1.02) * 1.02
        k = np.linspace(0, 1, rows)[:, None] ** 1.8  # dense at the rim, where the lid must clear the iris
        drop = lambda edge: top + (edge * top - top) * k
        rise = lambda edge: -top + (edge * top + top) * k
        U = np.repeat(uu[None], rows, 0)

        def lid(V, lift):
            p, nrm = on_face(U, V)
            q = np.clip(reach(U, V).ravel() / 1.02, 0, 1) ** 30
            p[:, 2] += lift * (1 - q) - .006 * q
            return p, nrm

        up0, n0 = lid(drop(LID_OPEN), .035)
        up1, _ = lid(drop(LID_SHUT), .037)
        lo0, n1 = lid(rise(LID_LOW), .031)
        lo1, _ = lid(rise(LID_SHUT + .06), .031)
        g = grid(cols, rows)
        count = len(up0)
        skin = add('Lid' + side, np.concatenate([up0, lo0]), [t[::-1] for t in g] + [tuple(i + count for i in t) for t in g], 'Skin', eye, np.concatenate([n0, n1]))
        blink(skin, np.concatenate([up1, lo1]))

        # Lash line along the edge of the upper lid, thinner at the inner corner.
        uu = .94 * a * np.sin(np.linspace(-np.pi / 2, np.pi / 2, 25))
        thick = lash * (.12 + .88 * np.clip(1 - np.abs(uu / (.94 * a)) ** 2.5, 0, 1))
        t = np.arange(6) * 2 * np.pi / 6

        def line(edge, lift, thick=thick):
            v = edge * outline(uu)
            p, _ = on_face(uu, v)
            p[:, 2] += np.maximum(lift * (1 - np.clip(reach(uu, v) / 1.02, 0, 1) ** 16), .002)
            return np.stack([p + np.stack([0 * thick, thick * np.sin(q), .55 * thick * np.cos(q)], -1) for q in t], 1).reshape(-1, 3)

        f = [(i * 6 + j, i * 6 + (j + 1) % 6, (i + 1) * 6 + (j + 1) % 6, (i + 1) * 6 + j) for i in range(24) for j in range(6)]
        f += [tuple(range(6))[::-1], tuple(144 + j for j in range(6))]
        rim = add('Lash' + side, line(LID_OPEN, .037), [q[::-1] for q in f], 'Lash', eye)
        blink(rim, line(LID_SHUT, .039, thick * 1.4))


def blink(o, closed):
    o.shape_key_add(name='Basis')
    key = o.shape_key_add(name='Blink')
    key.data.foreach_set('co', to_blender(closed).ravel())
    key.value = 0


def tint_lids():
    """Lids take the baked shade of the skin right behind them, so they do not show as patches."""
    meshes = {o.name: o for o in bpy.data.objects if o.type == 'MESH'}
    skin = meshes['Skin']
    co = np.array([v.co[:] for v in skin.data.vertices])
    shade = np.empty(len(co) * 4, np.float32)
    skin.data.color_attributes['Shade'].data.foreach_get('color', shade)
    shade = shade.reshape(-1, 4)[:, :3]
    for side in 'LR':
        eye, o = meshes['Eye' + side], meshes['Lid' + side]
        v = np.array([(eye.matrix_local @ q.co)[:] for q in o.data.vertices])
        close = np.linalg.norm(co - v.mean(0), axis=1) < .45
        best = np.argsort(((v[:, None] - co[close][None]) ** 2).sum(-1), 1)[:, :6]
        paint(o, shade[close][best].mean(1))


def add_eyes(parent):
    if EYE_STYLE != 'oval':
        return add_sclera_eyes(parent, EYE_STYLE)
    for s, name in ((1, 'EyeR'), (-1, 'EyeL')):
        x, y = s * EYE[0], EYE[1]
        z = float(face_z(x, y))
        c = np.array([x, y, z + .004])
        n = 28
        rings = []
        for a in np.linspace(.02, np.pi - .02, 18):
            b = np.arange(n) * 2 * np.pi / n
            rings.append(np.stack([.070 * np.sin(a) * np.cos(b), .117 * np.sin(a) * np.sin(b), np.full(n, .045 * np.cos(a))], -1))
        v, f = loft(rings)
        # Lie on the face: shear the oval with the local slope.
        nrm = surface_normal((x, y, z))
        v[:, 2] += -(nrm[0] * v[:, 0] + nrm[1] * v[:, 1]) / nrm[2]
        eye = add(name, v + c, f, 'Eye', parent, origin=c)
        hv = v.copy() * [.20, .17, .30] + [-.022, .05, .036]
        hv[:, 2] -= (nrm[0] * -.022 + nrm[1] * .05) / nrm[2]
        light = add(name + ' catchlight', hv, f, 'Catchlight')
        light.parent = eye


def add_brows(parent):
    for s in (-1, 1):
        u = np.linspace(0, 1, 5)
        x = s * (.155 + .375 * u)
        y = 1.52 + .055 * np.sin(np.pi * (u * .85 + .1)) - .045 * u
        z = face_z(x, y) + .018
        path = np.stack([x, y, z], -1)
        radius = lambda t: .072 * (1 - .28 * t) * max(0.0, 1 - abs(2 * t - 1) ** 5.5) ** .5 + .002
        v, f = tube(path, radius, n=16, count=44, flat=.62, up=lambda p: surface_normal(p), ease=True)
        add('Brow', v, f, 'Brows', parent)


def add_glasses(parent):
    cx, cy, hx, hy = .368, 1.195, .278, .226
    if EYE_STYLE == 'C':  # taller lenses for the large eyes; the top edge stays below the brows
        cy, hy = 1.172, .255
    wrap = lambda x: 1.125 - .66 * np.abs(x) ** 2.1
    for s in (-1, 1):
        a = np.linspace(0, 2 * np.pi, 72, endpoint=False)
        ex = lambda v, p: np.sign(v) * np.abs(v) ** p
        dx, dy = hx * ex(np.cos(a), .56), hy * ex(np.sin(a), .56)
        dx = dx * (1 + .055 * dy / hy)  # narrower towards the bottom
        x = s * cx + s * dx
        ring = np.stack([x, cy + dy, wrap(x)], -1)
        v, f = tube(ring, lambda t: .020 + .012 * ramp(np.sin(2 * np.pi * t), -.2, .75), n=10, closed=True)
        add('Rim', v, f, 'Glasses', parent)
        # End piece and temple, reaching the top of the ear.
        ox = s * (cx + hx + .012)
        start = [s * (cx + hx * .84), cy + hy * .80, wrap(ox) + .01]
        path = [start, [ox + s * .03, cy + hy * .84, wrap(ox) - .05], [s * .86, cy + hy * .82, .50], [s * .925, cy + hy * .72, .22], [s * .90, cy + hy * .66, -.06]]
        v, f = tube(path, lambda t: .026 + .010 * min(1, t * 12) - .015 * min(1, t * 3), n=10, count=26)
        add('Temple', v, f, 'Glasses', parent)
    w = cx - hx
    path = [[-w + .004, 1.280, wrap(w)], [-w * .4, 1.317, 1.135], [w * .4, 1.317, 1.135], [w - .004, 1.280, wrap(w)]]
    v, f = tube(path, .022, n=10, count=16)
    add('Bridge', v, f, 'Glasses', parent)


# ---------------------------------------------------------------- hair

HAIR_CORE = np.array([0, 1.35, -.05])


def scalp(p):
    d = ellipsoid(p, (0, 1.58, -.06), (.955, .88, .93))
    d = smin(d, ellipsoid(p, (0, 1.05, -.30), (.74, .62, .60)), .25)
    z = p[:, 2]
    line = np.interp(z, [-.32, -.20, .02, .30, .42, .62, .80, 1.0], [.45, .62, 1.30, 1.42, 1.50, 1.80, 2.0, 2.05]).astype(np.float32)
    d = smax(d, (line - p[:, 1]) * .75, .06)
    # Sideburns: a thin layer lying on the skin, growing out of the hair above.
    q = p.copy()
    q[:, 0] = 0
    burn = smax(face(p) - (.006 + .038 * ramp(p[:, 1], 1.0, 1.2)).astype(np.float32), chain(q, [(0, 1.62, .27), (0, 1.07, .285)], [.15, .085], .02), .03)
    return smin(d, burn, .07)


def lock(parent, points, width, thick, tip=1.9, start=.55, lean=0.0, normal=None, name='Lock', count=52, n=26, crease=.26):
    """A pillow-shaped tapered strand. `lean` rolls the cross-section around the path."""
    where = .5 - .5 * np.cos(np.pi * np.linspace(0, 1, count) ** .9)  # denser towards root and tip
    path = catmull(points, 160)
    path = np.stack([np.interp(where, np.linspace(0, 1, 160), path[:, i]) for i in range(3)], -1)
    tangent = unit(np.gradient(path, axis=0))
    rings = []
    for j in range(count):
        t = where[j]
        out = path[j] - HAIR_CORE if normal is None else np.asarray(normal, float)
        out = unit(out * [1, .8, 1])
        out = unit(out - tangent[j] * (out @ tangent[j]))
        side = np.cross(tangent[j], out)
        if lean:
            c, s = np.cos(np.radians(lean)), np.sin(np.radians(lean))
            side, out = side * c + out * s, out * c - side * s
        grow = start + (1 - start) * (min(1, t / .38) * (2 - min(1, t / .38)))
        fall = max(0.0, 1 - max(0.0, (t - .35) / .65) ** tip) ** .62
        head = (1 - (1 - min(1.0, t / .07)) ** 2) ** .5  # rounded root
        w, h = width * grow * fall * head + .004, thick * grow * max(fall, 0) ** .8 * head + .004
        a = np.arange(n) * 2 * np.pi / n
        ca, sa = np.cos(a), np.sin(a)
        groove = 1 - crease * np.exp(-((ca - .22) / .20) ** 2) * ramp(t, .08, .3) * (1 - ramp(t, .6, .9))
        rings.append(path[j] + (np.sign(ca) * np.abs(ca) ** .85 * w)[:, None] * side + (sa * np.where(sa > 0, h * groove, h * .7))[:, None] * out)
    v, f = loft(rings)
    return add(name, v, f, 'Hair', parent)


def on_head(s, azimuth, elevation, lift=0.0):
    """Point on the round hair silhouette. Azimuth 0 is the face, 90 the ear, 180 the back."""
    a, e = np.radians([azimuth, elevation])
    r = np.array([1.03, .93, 1.0]) * (1 + lift)
    if elevation < 0:
        r = r * [1 + .25 * np.sin(e), 1, 1 + .22 * np.sin(e)]
    return np.array([0, 1.50, -.06]) + r * [s * np.cos(e) * np.sin(a), np.sin(e), np.cos(e) * np.cos(a)]


def add_hair(parent):
    sdf('Scalp', scalp, (-1.05, .35, -1.1), (1.05, 2.55, 1.0), .024, 'Hair', parent)
    L = lambda pts, w, h, **k: lock(parent, pts, w, h, **k)
    for s in (-1, 1):
        m = lambda pts: [(s * x, y, z) for x, y, z in pts]
        c = lambda pts: [on_head(s, *q) for q in pts]
        far = s > 0
        # Curtain fringe: rises from the part, rolls forward, comes down to the temple and curls out.
        if far:
            L(m([(.02, 2.0, .97), (.13, 2.12, 1.05), (.34, 2.13, 1.08), (.58, 1.94, 1.02), (.76, 1.70, .86), (.87, 1.52, .70), (.96, 1.46, .59)]), .175, .15, start=.46)
            L(m([(.07, 2.12, .93), (.34, 2.26, 1.02), (.66, 2.09, .95), (.90, 1.80, .74), (1.02, 1.60, .54), (1.12, 1.55, .43), (1.21, 1.61, .36)]), .20, .16, start=.5)
            L(m([(.05, 2.26, .74), (.34, 2.38, .86), (.70, 2.22, .78), (.99, 1.97, .52), (1.16, 1.84, .35), (1.31, 1.89, .27)]), .235, .175, start=.5)
        else:
            L(m([(.02, 2.0, .98), (.12, 2.13, 1.07), (.33, 2.17, 1.13), (.60, 2.00, 1.08), (.83, 1.74, .89), (.99, 1.57, .68), (1.13, 1.55, .54), (1.26, 1.65, .46)]), .225, .175, start=.42)
            L(m([(.04, 2.26, .74), (.32, 2.38, .88), (.70, 2.24, .80), (.98, 1.99, .56), (1.17, 1.87, .37), (1.32, 1.95, .28)]), .25, .18, start=.5)
        # Underside of the fringe: draws the arched hairline.
        L(m([(-.02, 1.98, .95), (.20, 2.04, .98), (.48, 1.96, .94), (.73, 1.74, .76), (.86, 1.52, .52)]), .15, .12, start=.55, crease=0)
        # Crown row, from the part down to eye-brow height.
        L(c([(20, 80, .0), (56, 62, .10), (76, 38, .11), (90, 20, .09), (100, 14, .20)]), .26, .17, start=.6)
        L(c([(70, 82, .0), (98, 58, .10), (112, 34, .11), (124, 14, .06), (132, 5, .12)]), .27, .17, start=.6)
        L(c([(120, 82, .0), (134, 58, .10), (146, 32, .11), (155, 10, .06), (164, 0, .11)]), .27, .17, start=.6)
        # Middle row, overlapping the ears.
        L(c([(56, 24, .0), (72, 12, .07), (86, -2, .10), (98, -10, .19)]), .17, .13)
        L(c([(84, 30, .0), (100, 12, .08), (112, -6, .08), (122, -20, .12)]), .22, .15)
        L(c([(116, 26, .0), (128, 6, .09), (140, -14, .08), (149, -26, .12)]), .24, .15)
        L(c([(146, 22, .0), (158, 0, .08), (167, -20, .08), (173, -32, .12)]), .24, .15)
        # Nape.
        L(c([(108, -8, .0), (118, -28, .08), (126, -48, .10), (130, -62, .16)]), .20, .13)
        L(c([(138, -12, .0), (144, -34, .08), (150, -54, .10), (152, -66, .16)]), .22, .13)
    L([on_head(1, 176, 84), on_head(1, 178, 56, .10), on_head(1, 183, 28, .11), on_head(1, 186, 4, .10)], .25, .17, start=.6)
    L([on_head(1, 180, -10), on_head(1, 180, -34, .09), on_head(1, 180, -54, .10), on_head(1, 180, -68, .14)], .24, .13)


# ---------------------------------------------------------------- shirt
# World space: the body faces the laptop at +Z.

def torso(p):
    """Closed shirt volume without the neck opening."""
    q = p * arr((1, 1, 1))
    d = ellipsoid(q, (0, -.78, -.09), (.80, .86, .58))
    d = smin(d, ellipsoid(q, (0, -1.32, -.06), (.80, .52, .60)), .3)
    d = smin(d, chain(q, [(-.60, -.40, -.10), (-.26, -.17, -.09), (.26, -.17, -.09), (.60, -.40, -.10)], [.25, .27, .27, .25], .1), .22)
    return smax(d, -1.70 - p[:, 1], .16)


def shirt(p):
    d = torso(p)
    neck = capsule(p, (0, -.42, .0), (0, .6, -.02), .345, .40)
    vee = np.maximum((np.abs(p[:, 0]) - .46 * (p[:, 1] + .36)) * .908, .05 - p[:, 2])
    return smax(d, -smin(neck, vee, .08), .045)


def torso_z(x, y):
    return face_z(x, y, torso)


def add_collar(parent):
    """Stand and fall in one sheet: up inside, over the fold, down outside, all the way round the neck."""
    keys = np.array([0, 40, 75, 110, 140, 160, 174.])
    top = np.array([[0, .34, -.44], [.27, .325, -.36], [.38, .265, -.14], [.375, .185, .12], [.285, .095, .29], [.18, .02, .365], [.085, -.04, .355]])
    low = np.array([[0, .13, -.69], [.40, .11, -.57], [.60, .05, -.20], [.60, -.04, .15], [.51, -.15, .40], [.43, -.23, .53], [.35, -.28, .60]])
    angle = np.linspace(0, 174, 40)
    path = lambda k: np.stack([np.interp(angle, np.linspace(0, 174, 240), catmull_by(keys, k)[:, i]) for i in range(3)], -1)
    t, l = path(top), path(low)
    half = []
    for a, b in zip(t, l):
        axis = np.array([0, a[1], -.02])
        out = unit((a - axis) * [1, 0, 1])
        inner = a - out * (.012 + .07 * np.clip((.16 - a[1]) / .15, 0, 1))
        front = np.clip((.16 - a[1]) / .15, 0, 1)
        deep = np.clip((a[1] + .04) / .3, .12, 1)
        ring = [inner + [0, -.34 * deep, 0], inner + [0, -.2 * deep, 0], inner + [0, -.08, 0], inner + [0, -.02, 0], a + [0, .012, 0] + out * .012]
        for v in np.linspace(.14, 1, 9):
            q = a + (b - a) * v + out * .02 + (np.array([0, .055, 0]) + out * .035) * np.sin(np.pi * v) * (1 - .75 * front)
            ring.append(q)
        half.append(ring)
    half = np.array(half)
    half_front = ramp(angle, 105, 168)
    m = half.shape[1]
    mirrored = half[:0:-1] * [-1, 1, 1]
    sheet = np.concatenate([mirrored, half]).reshape(-1, 3)
    # Rest the fall on the shirt instead of guessing its height.
    outer = (np.arange(len(sheet)) % m) >= 5
    for _ in range(12):
        p = sheet.astype(np.float32)
        d = torso(p)
        far = np.interp(np.arange(len(sheet)) % m, [5, m - 6, m - 3, m - 1], [.5, .11, .055, .022])
        front = np.repeat(np.concatenate([half_front[:0:-1], half_front]), m)
        snug = np.interp(np.arange(len(sheet)) % m, [5, 6, 7, 9, m - 1], [.13, .10, .07, .035, .022])
        far = far + (np.minimum(snug, far) - far) * front  # the points lie flat on the chest
        push = np.where(outer, np.clip(.024 - d, 0, None) + np.clip(far - d, None, 0), 0)
        sheet = sheet + gradient(torso, p) * push[:, None] * .7
    n = len(sheet) // m
    faces = [(j * m + i, j * m + i + 1, (j + 1) * m + i + 1, (j + 1) * m + i) for j in range(n - 1) for i in range(m - 1)]
    o = add('Collar', sheet, faces, 'Shirt', parent)
    solid = o.modifiers.new('Cloth', 'SOLIDIFY')
    solid.thickness, solid.offset = .042, -1
    soft = o.modifiers.new('Soft', 'SUBSURF')
    soft.levels = soft.render_levels = 1
    apply(o)
    return o


def catmull_by(keys, points, n=240):
    from numpy import interp
    fine = np.linspace(keys[0], keys[-1], n)
    out = np.empty((n, points.shape[1]))
    # Cubic Hermite with finite-difference slopes; symmetric at the back seam.
    slope = np.gradient(points, keys, axis=0)
    slope[0] *= [1, 0, 0]
    i = np.clip(np.searchsorted(keys, fine, 'right') - 1, 0, len(keys) - 2)
    h = (keys[i + 1] - keys[i])[:, None]
    u = (fine - keys[i])[:, None] / h
    out = (2 * u ** 3 - 3 * u ** 2 + 1) * points[i] + (u ** 3 - 2 * u ** 2 + u) * h * slope[i] + (-2 * u ** 3 + 3 * u ** 2) * points[i + 1] + (u ** 3 - u ** 2) * h * slope[i + 1]
    return out


def ramp(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def add_placket(parent):
    y = np.linspace(-.315, -1.62, 34)
    rows = []
    for x, lift in [(-.10, -.02), (-.092, .008), (-.075, .016), (0, .017), (.075, .016), (.092, .008), (.10, -.02)]:
        rows.append(np.stack([np.full_like(y, x), y, torso_z(np.full_like(y, x), y) + lift], -1))
    add('Placket', np.concatenate(rows), grid(len(y), len(rows)), 'Shirt', parent)
    for yy in (-.50, -.83, -1.16, -1.48):
        n = 20
        c = np.array([0, yy, float(torso_z(0, yy)) + .017])
        nrm = gradient(torso, arr(c).reshape(-1, 3))[0]
        u = unit(np.cross([0, 1, 0], nrm))
        w = np.cross(nrm, u)
        a = np.arange(n) * 2 * np.pi / n
        rings = [c + (np.cos(a)[:, None] * u + np.sin(a)[:, None] * w) * r + nrm * h for r, h in [(.052, -.01), (.056, .008), (.050, .021), (.036, .028), (.018, .030), (.004, .030)]]
        v, f = loft(rings)
        add('Button', v, f, 'Shirt', parent)


def add_shirt(parent):
    sdf('Shirt', shirt, (-1.1, -1.9, -.95), (1.1, .35, .8), .018, 'Shirt', parent)
    add_collar(parent)
    add_placket(parent)


# ---------------------------------------------------------------- arms
# Bone name -> (head, tail, parent) for the side at -X; the other side is mirrored.

SHOULDER, ELBOW, WRIST = np.array([-.66, -.40, -.10]), np.array([-.97, -1.12, .16]), np.array([-.42, -1.065, 1.24])
UPPER, FORE = unit(ELBOW - SHOULDER), unit(WRIST - ELBOW)
MIDDLE = ELBOW + (WRIST - ELBOW) * .55
# The hand is modelled open; the clips curl it onto the keyboard.
KNUCKLES = [WRIST + np.array(q) for q in ((-.172, -.005, .33), (-.060, .012, .37), (.056, .012, .37), (.168, .0, .335))]
FAN = np.radians([-15, -5, 4, 13])
FINGER = [np.array([np.sin(a), 0, np.cos(a)]) * n for a, n in zip(FAN, (.145, .185, .195, .18))]
TIP = [np.array([np.sin(a), 0, np.cos(a)]) * n for a, n in zip(FAN, (.115, .15, .155, .14))]
THUMB = [WRIST + np.array(q) for q in ((.10, -.02, .10), (.262, -.02, .225), (.345, -.015, .355))]


def bone_table():
    table = {'Shoulder': (SHOULDER, ELBOW, None), 'Elbow': (ELBOW, MIDDLE, 'Shoulder'), 'Twist': (MIDDLE, WRIST, 'Elbow'),
             'Wrist': (WRIST, WRIST + [0, 0, .3], 'Twist')}
    for i in range(4):
        k = KNUCKLES[i]
        table[f'Finger{i}'] = (k, k + FINGER[i], 'Wrist')
        table[f'Tip{i}'] = (k + FINGER[i], k + FINGER[i] + TIP[i], f'Finger{i}')
    table['Finger4'] = (THUMB[0], THUMB[1], 'Wrist')
    table['Tip4'] = (THUMB[1], THUMB[2], 'Finger4')
    return table


def fingers(p):
    out = [chain(p, [k - f * .7, k, k + f, k + f + t], [.074, .070, .068, .062], .03) for k, f, t in zip(KNUCKLES, FINGER, TIP)]
    d = out[0]
    for o in out[1:]:
        d = smin(d, o, .02)
    return d


def arm(p):
    d = chain(p, [ELBOW, ELBOW + (WRIST - ELBOW) * .45, WRIST], [.225, .215, .150], .10)
    palm = ellipsoid(p, WRIST + [0, .0, .205], (.235, .108, .235))
    palm = smin(palm, ellipsoid(p, WRIST + [.10, -.02, .14], (.13, .10, .16)), .08)  # heel of the thumb
    d = smin(d, palm, .16)
    d = smin(d, fingers(p), .06)
    return smin(d, chain(p, THUMB, [.090, .078, .066], .04), .07)


def cylinder(p, a, axis, start, end, r0, r1, soft):
    q = p - arr(a)
    t = q @ arr(axis)
    radial = length(q - t[:, None] * arr(axis))
    r = r0 + (r1 - r0) * np.clip((t - start) / (end - start), 0, 1)
    x, y = radial - r + soft, np.abs(t - (start + end) / 2) - (end - start) / 2 + soft
    return np.sqrt(np.maximum(x, 0) ** 2 + np.maximum(y, 0) ** 2) + np.minimum(np.maximum(x, y), 0) - soft


def sleeve(p):
    d = chain(p, [SHOULDER, SHOULDER + (ELBOW - SHOULDER) * .5, ELBOW, ELBOW + FORE * .20], [.335, .335, .325, .29], .2)
    # The cloth slumps over the cuff and creases in the bend.
    d = smin(d, ellipsoid(p, ELBOW + FORE * .04 + np.array([-.01, -.04, 0]), (.32, .325, .30)), .12)
    q = p - arr(ELBOW)
    near = np.exp(-(q * q).sum(-1) / .12)
    d = d + .009 * near * np.sin((q @ arr(unit(UPPER + FORE))) * 26)
    # The open end stays hidden inside the cuff.
    d = smax(d, (q @ arr(FORE)) - .30, .04)
    return smax(d, -cylinder(p, ELBOW, FORE, .16, .9, .245, .25, .02), .02)


def cuff():
    """Two rolled folds as a clean lathe around the forearm."""
    profile = [(.20, .27), (.125, .285), (.115, .312), (.135, .332), (.18, .340), (.25, .342), (.31, .338), (.335, .322),
               (.345, .320), (.350, .338), (.375, .356), (.44, .360), (.51, .356), (.545, .340), (.553, .315), (.54, .285), (.50, .268), (.36, .262)]
    path = catmull([(t, r, 0) for t, r in profile], 46)
    side = unit(np.cross(FORE, [0, 1, 0]))
    up = np.cross(side, FORE)
    a = np.arange(40) * 2 * np.pi / 40
    wobble = 1 + .012 * np.sin(2 * a + .6) + .008 * np.sin(3 * a)
    rings = [ELBOW + FORE * (t + .008 * np.sin(2 * a)[:, None]) + r * wobble[:, None] * (np.cos(a)[:, None] * side + np.sin(a)[:, None] * up) for t, r, _ in path]
    return loft(rings, caps=False)


def arm_weights(p, side_sleeve):
    elbow = ramp((p - ELBOW) @ unit(UPPER + FORE), -.17, .17)
    if side_sleeve:
        return {'Shoulder': 1 - elbow, 'Elbow': elbow}
    w = {}
    along = (p - ELBOW) @ FORE
    total = np.linalg.norm(WRIST - ELBOW)
    twist = ramp(along, total * .36, total * .74)
    wrist = ramp(along, total * .78, total * 1.06)
    # Fingers: by distance to each finger's own axis.
    axes = [[k, k + f, k + f + t] for k, f, t in zip(KNUCKLES, FINGER, TIP)] + [THUMB]
    dist = np.stack([chain(p.astype(np.float32), a, [0, 0, 0], .001) for a in axes], -1)
    share = np.exp(-(dist - dist.min(-1, keepdims=True)) * 80.0)
    share /= share.sum(-1, keepdims=True)
    rest = np.ones(len(p))
    for i, a in enumerate(axes):
        d0, d1 = unit(a[1] - a[0]), unit(a[2] - a[1])
        begin = share[:, i] * (ramp((p - a[0]) @ d0, .03, .16) if i == 4 else ramp((p - a[0]) @ d0, -.05, .08))
        end = begin * ramp((p - a[1]) @ unit(d0 + d1), -.06, .06)
        w[f'Finger{i}'], w[f'Tip{i}'] = begin - end, end
        rest = rest - begin
    w['Wrist'] = rest * wrist
    w['Twist'] = rest * (1 - wrist) * twist
    w['Elbow'] = rest * (1 - wrist) * (1 - twist)
    return w


def add_arms(root):
    bpy.ops.object.armature_add()
    rig = bpy.context.object
    rig.name = 'DeveloperRig'
    rig.parent = root
    bpy.ops.object.mode_set(mode='EDIT')
    edit = rig.data.edit_bones
    edit.remove(edit[0])
    for s, side in ((1, 'L'), (-1, 'R')):
        for name, (a, b, parent) in bone_table().items():
            bone = edit.new(f'{name}.{side}')
            bone.head, bone.tail = (Vector(to_blender([np.asarray(q) * [s, 1, 1]])[0]) for q in (a, b))
            if parent:
                bone.parent = edit[f'{parent}.{side}']
    bpy.ops.object.mode_set(mode='OBJECT')
    low, high = (-1.45, -1.62, -.55), (.12, .1, 2.12)  # past the thumb tip, or it is cut flat
    for f, step, mat, name, is_sleeve in ((arm, .016, 'Skin', 'Arm', False), (sleeve, .016, 'Shirt', 'Sleeve', True)):
        v, faces, n = polygonize(f, low, high, step * FINE)
        weights = arm_weights(v.astype(float), is_sleeve)
        for s, side in ((1, 'L'), (-1, 'R')):
            fs = faces if s == 1 else faces[:, ::-1]
            o = add(f'{name}{side}', v * [s, 1, 1], fs, mat, rig, n * [s, 1, 1])
            for bone, w in weights.items():
                group = o.vertex_groups.new(name=f'{bone}.{side}')
                q = np.round(w * 64).astype(int)  # few distinct values: assign in batches
                for level in np.unique(q[q > 0]):
                    group.add(np.nonzero(q == level)[0].tolist(), level / 64, 'REPLACE')
            o.modifiers.new('Rig', 'ARMATURE').object = rig
    v, faces = cuff()
    for s, side in ((1, 'L'), (-1, 'R')):
        o = add(f'Cuff{side}', v * [s, 1, 1], faces if s == -1 else [f[::-1] for f in faces], 'Shirt', rig)
        o.vertex_groups.new(name=f'Elbow.{side}').add(range(len(v)), 1, 'REPLACE')
        o.modifiers.new('Rig', 'ARMATURE').object = rig
    return rig


# ---------------------------------------------------------------- legs, chair, laptop
# The legs are modelled seated, which stays the rest pose; StandUp straightens them. Points for the side at -X.

HIP, KNEE, ANKLE, TOE = np.array([-.36, -1.68, .05]), np.array([-.41, -1.71, .98]), np.array([-.41, -2.66, .97]), np.array([-.42, -2.86, 1.45])
PELVIS = (np.array([0, -1.68, 0.]), np.array([0, -1.3, 0.]))
THIGH, SHIN = unit(KNEE - HIP), unit(ANKLE - KNEE)


def leg_weights(p):
    """Trousers: pelvis across the hip crease into the thigh, thigh across the knee into the shin."""
    q = p.copy()
    q[:, 0] = -np.abs(q[:, 0])
    # Between the thighs the cloth belongs to the pelvis, so the crotch does not tear when the legs part.
    leg = ramp((q - HIP) @ THIGH, -.10, .30) * ramp(np.abs(p[:, 0]), .04, .22)
    knee = ramp((q - KNEE) @ unit(THIGH + SHIN), -.14, .14)
    return {'Pelvis': 1 - leg, 'Thigh': leg * (1 - knee), 'Shin': leg * knee}


def gltf_points(o):
    """Vertex positions in glTF axes; the rig sits at the origin, so local is model space."""
    v = np.empty(len(o.data.vertices) * 3)
    o.data.vertices.foreach_get('co', v)
    v = v.reshape(-1, 3)
    return np.stack([v[:, 0], v[:, 2], -v[:, 1]], -1)


def add_groups(o, rig, weights):
    for bone, w in weights.items():
        group = o.vertex_groups.new(name=bone)
        q = np.round(w * 64).astype(int)  # few distinct values: assign in batches
        for level in np.unique(q[q > 0]):
            group.add(np.nonzero(q == level)[0].tolist(), level / 64, 'REPLACE')
    o.modifiers.new('Rig', 'ARMATURE').object = rig


def add_legs(rig):
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')
    edit = rig.data.edit_bones
    pelvis = edit.new('Pelvis')
    pelvis.head, pelvis.tail = (Vector(to_blender([q])[0]) for q in PELVIS)
    for s, side in ((1, 'L'), (-1, 'R')):
        parent = pelvis
        for name, a, b in (('Thigh', HIP, KNEE), ('Shin', KNEE, ANKLE), ('Foot', ANKLE, TOE)):
            bone = edit.new(f'{name}.{side}')
            bone.head, bone.tail = (Vector(to_blender([np.asarray(q) * [s, 1, 1]])[0]) for q in (a, b))
            bone.parent = parent
            parent = bone
    bpy.ops.object.mode_set(mode='OBJECT')
    trousers_o = sdf('Trousers', trousers, (-1.0, -2.8, -.8), (1.0, -1.2, 1.5), .028, 'Trousers', rig)
    v = gltf_points(trousers_o)
    w = leg_weights(v)
    left = v[:, 0] < 0
    add_groups(trousers_o, rig, {'Pelvis': w['Pelvis'], **{f'{name}.{side}': w[name] * (left if side == 'L' else ~left)
                                                          for name in ('Thigh', 'Shin') for side in ('L', 'R')}})
    shoes_o = sdf('Shoes', shoe, (-.75, -3.0, .65), (.75, -2.4, 1.75), .017, 'Shoes', rig)
    v = gltf_points(shoes_o)
    add_groups(shoes_o, rig, {'Foot.L': (v[:, 0] < 0).astype(float), 'Foot.R': (v[:, 0] >= 0).astype(float)})


def trousers(p):
    d = ellipsoid(p, (0, -1.68, -.04), (.80, .30, .60))
    q = p.copy()
    q[:, 0] = np.abs(q[:, 0])
    leg = chain(q, [(.36, -1.68, .05), (.41, -1.71, .98), (.41, -2.20, 1.0), (.41, -2.66, .97)], [.32, .285, .245, .215], .10)
    leg = smin(leg, cylinder(q, (.41, -2.66, .97), (0, 1, 0), -.03, .10, .235, .235, .03), .02)
    return smin(d, smax(leg, -2.70 - p[:, 1], .02), .12)


def shoe(p):
    q = p.copy()
    q[:, 0] = np.abs(q[:, 0]) - .42
    upper = smin(ellipsoid(q, (0, -2.80, 1.36), (.215, .165, .30)), ellipsoid(q, (0, -2.74, 1.03), (.19, .20, .25)), .14)
    upper = smin(upper, chain(q, [(0, -2.62, 1.02), (0, -2.72, 1.28)], [.13, .11], .02), .08)
    upper = smax(upper, -2.86 - p[:, 1], .02)
    sole = rounded_box(q, (0, -2.885, 1.23), (.235, .05, .45), .05)
    outline = length((q - arr((0, 0, 1.23)))[:, [0, 2]] / arr((.235, .45))) - 1
    sole = smax(sole, outline * .22, .05)
    rows = np.minimum.reduce([np.abs((p[:, 2] - 1.20 - i * .085) + .5 * (p[:, 1] + 2.66)) for i in range(3)]) - .020
    laces = smax(smax(upper - .020, rows, .015), np.abs(q[:, 0]) - .10, .02)
    return smin(smin(upper, laces, .015), sole, .012)


def slab(name, w, h, t, corner, bevel, mat, parent=None, place=None, n=7):
    """Rounded plate in X/Y with thickness Z and softened edges."""
    a = np.concatenate([np.linspace(q * np.pi / 2, (q + 1) * np.pi / 2, n) for q in range(4)])
    sx = np.repeat([1, -1, -1, 1], n)
    sy = np.repeat([1, 1, -1, -1], n)

    def ring(inset, z):
        c = corner - inset
        return np.stack([sx * (w / 2 - corner) + c * np.cos(a), sy * (h / 2 - corner) + c * np.sin(a), np.full(len(a), z)], -1)
    steps = [(bevel * (1 - np.sin(b)), bevel * (1 - np.cos(b))) for b in np.linspace(0, np.pi / 2, 4)]
    rings = [ring(i, -t / 2 + z) for i, z in steps] + [ring(i, t / 2 - z) for i, z in steps[::-1]]
    # Flat faces get their own ring so shading does not bleed over the plate.
    rings = [ring(bevel * 1.4, -t / 2)] + rings + [ring(bevel * 1.4, t / 2)]
    v, f = loft(rings)
    return add(name, v if place is None else place(v), f, mat, parent)


def add_furniture(root):
    back = lambda p: smax(rounded_box(p, (0, -1.38, -.90), (.92, .78, .13), .13), length((p - arr((0, -1.38, -.9)))[:, :2] * arr((1, 1.05))) - 1.09, .1)
    sdf('Chair back', back, (-1.05, -2.3, -1.15), (1.05, -.45, -.6), .032, 'Chair', root)
    sdf('Chair seat', lambda p: rounded_box(p, (0, -2.02, -.05), (.88, .13, .80), .12), (-1, -2.25, -.95), (1, -1.8, .85), .036, 'Chair', root)
    # Laptop: moved and turned a little off the body's axis, so the lid does not hide the near hand.
    turn = rotation(y=9)
    desk = lambda v: (np.asarray(v, float) - [0, -1.36, 1.65]) * .88 @ turn.T + [.23, -1.36, 1.71]
    flat = lambda c: (lambda v: desk(np.stack([v[:, 0], v[:, 2], -v[:, 1]], -1) + np.asarray(c)))
    slab('Laptop base', 2.06, 1.24, .10, .11, .035, 'Aluminium', root, flat((0, -1.31, 1.65)))
    slab('Keyboard bed', 1.84, .70, .012, .04, .004, 'Keys', root, flat((0, -1.256, 1.74)), n=4)
    slab('Trackpad', .62, .27, .012, .04, .004, 'Aluminium', root, flat((0, -1.257, 1.19)), n=4)
    keys_v, keys_f = [], []

    def key(x, z, w, d):
        k = len(keys_v)
        for up, inset in ((0, 0), (1, .012)):
            for cx, cz in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                keys_v.append((x + cx * (w / 2 - inset), -1.252 + up * .024, z + cz * (d / 2 - inset)))
        keys_f.extend([(k + 7, k + 6, k + 5, k + 4)] + [(k + i, k + 4 + i, k + 4 + (i + 1) % 4, k + (i + 1) % 4) for i in range(4)])
    for row in range(5):
        for col in range(12):
            key(-.825 + col * .15, 1.55 + row * .125, .132, .105)
    key(0, 1.44, .74, .085)
    for x in (-.75, -.54, .54, .75):
        key(x, 1.44, .17, .085)
    keys = add('Keys', desk(keys_v), keys_f, 'Keys', root)
    keys.data.polygons.foreach_set('use_smooth', np.zeros(len(keys.data.polygons), bool))
    tilt = rotation(x=12)
    lid = lambda z: (lambda v: desk((v + [0, 0, z]) @ tilt.T + [0, -.52, 2.36]))
    slab('Laptop lid', 2.10, 1.47, .075, .11, .030, 'Aluminium', root, lid(0))
    slab('Display', 2.0, 1.37, .012, .08, .004, 'Screen', root, lid(-.040))
    v, f = tube([(-.80, -1.245, 2.205), (0, -1.245, 2.205), (.80, -1.245, 2.205)], .05, n=12, count=3)
    add('Hinge', desk(v), f, 'Keys', root)
    lines = {k: ([], []) for k in ('Code blue', 'Code green', 'Code gold', 'Code coral')}
    names = list(lines)
    rng = np.random.default_rng(4)
    for row in range(15):
        x = .52 - .05 * (row * 7 % 4)  # the reader sits at -Z, so lines start at +X
        for part in range(1 + row % 3):
            w = .12 + .26 * rng.random()
            vs, fs = lines[names[(row + part * 2) % 4]]
            k = len(vs)
            y = .53 - row * .073
            vs.extend(lid(-.0475)(np.array([[x, y, 0], [x, y - .026, 0], [x - w, y - .026, 0], [x - w, y, 0]])).tolist())
            fs.append((k, k + 1, k + 2, k + 3))
            x -= w + .03
    for name, (vs, fs) in lines.items():
        add(name, vs, fs, name, root)
    return empty('LaptopScreenAnchor', root, Matrix.Translation(to_blender(desk([(0, .21, 2.51)]))[0]))


# ---------------------------------------------------------------- body

def build_head(root):
    head = empty('Head', root, Matrix.Translation(to_blender([HEAD_PIVOT])[0]))
    r = HEAD_TURN
    b = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]], float)
    turn = Matrix((b @ r @ b.T).tolist()).to_4x4()
    pose = empty('HeadPose', head, Matrix.Translation(to_blender([HEAD_DROP])[0]) @ turn @ Matrix.Translation(-Vector(to_blender([HEAD_PIVOT])[0])))
    sdf('Skin', skin_head, (-1.35, -.75, -1.1), (1.35, 2.5, 1.35), .018, 'Skin', pose)
    add_mouth(pose)
    add_eyes(pose)
    add_brows(pose)
    add_glasses(pose)
    add_hair(pose)
    return head


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    materials.clear()


def join(objects, name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    if len(objects) > 1:
        bpy.ops.object.join()
    objects[0].name = objects[0].data.name = name
    return objects[0]


def merge_static():
    """One mesh per material and parent; eyes stay separate so code can move them."""
    groups = {}
    for o in bpy.data.objects:
        if o.type == 'MESH' and not o.name.startswith(('Eye', 'Pupil', 'Lid', 'Lash', 'Arm', 'Sleeve', 'Cuff')):
            name = 'Collar' if o.name.startswith(('Collar', 'Placket', 'Button')) else o.data.materials[0].name
            groups.setdefault((o.parent.name if o.parent else '', name), []).append(o)
    for (_, name), objects in groups.items():
        join(objects, name)


def bake_shading():
    """Soft contact shading in vertex colours: gives real-time light the depth of the design renders."""
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 48
    if not scene.world:
        scene.world = bpy.data.worlds.new('World')
    scene.world.light_settings.distance = .7
    meshes = {o.name: o for o in bpy.data.objects if o.type == 'MESH'}
    head = [n for n, o in meshes.items() if o.parent and o.parent.name == 'HeadPose']
    # Amount of darkening per channel: warm on skin, neutral on cloth.
    plan = [(('Skin',), ['Skin', 'Hair', 'Shirt', 'Collar'], (.30, .52, .66)), (('Hair',), head, (.62, .64, .66)), (('Teeth', 'Mouth', 'Tongue'), head, (.45, .55, .55)),
            (('Shirt', 'Collar'), ['Shirt', 'Collar', 'Skin'], (.46, .43, .36)), (('ArmL', 'ArmR'), ['SleeveL', 'SleeveR', 'CuffL', 'CuffR', 'ArmL', 'ArmR'], (.26, .46, .60)),
            (('SleeveL', 'SleeveR', 'CuffL', 'CuffR'), ['SleeveL', 'SleeveR', 'CuffL', 'CuffR'], (.46, .43, .36)), (('Trousers', 'Chair', 'Shoes'), ['Trousers', 'Chair', 'Shoes', 'Shirt'], (.55, .55, .55))]
    for targets, casters, strength in plan:
        for n, o in meshes.items():
            o.hide_render = n not in casters
        for name in targets:
            o = meshes[name]
            bpy.ops.object.select_all(action='DESELECT')
            o.select_set(True)
            bpy.context.view_layer.objects.active = o
            layer = o.data.color_attributes.new('Shade', 'FLOAT_COLOR', 'POINT')
            o.data.color_attributes.active_color = layer
            bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
            c = np.empty(len(layer.data) * 4, np.float32)
            layer.data.foreach_get('color', c)
            c = c.reshape(-1, 4)
            ao = np.clip(c[:, :1] * 1.12, 0, 1)
            c[:, :3] = 1 - (1 - ao) * np.array(strength)
            if name == 'Hair':  # roots and sideburns, lying on the skin, are darker than the locks
                v = np.empty(len(o.data.vertices) * 3, np.float32)
                o.data.vertices.foreach_get('co', v)
                v = v.reshape(-1, 3)
                near = 1 - ramp(face(np.stack([v[:, 0], v[:, 2], -v[:, 1]], -1)), .07, .16)
                c[:, :3] *= (1 - .55 * near)[:, None]
            c[:, 3] = 1
            layer.data.foreach_set('color', c.ravel())
    for o in meshes.values():
        o.hide_render = False


def build():
    # Everything that gets up goes under Hips; the chair and the laptop stay at the root.
    hips = empty('Hips')
    root = empty('Torso', hips, Matrix.Translation(to_blender([(0, -1.5, 0)])[0]))
    shift = empty('TorsoPose', root, Matrix.Translation(to_blender([(0, 1.5, 0)])[0]))
    head = build_head(shift)
    add_shirt(shift)
    add_legs(add_arms(hips))
    add_furniture(None)
    return head


def preview(parts='all'):
    root = empty('Torso')
    build_head(root)
    if parts != 'head':
        add_shirt(root)
    if parts == 'all':
        add_legs(add_arms(None))
        add_furniture(None)


def main():
    reset()
    build()
    merge_static()
    bake_shading()
    if EYE_STYLE != 'oval':
        tint_lids()
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT / 'developer-v2.blend'), compress=True)
    bpy.ops.export_scene.gltf(filepath=str(OUT / 'developer-v2-export.glb'), export_format='GLB', export_yup=True, export_animations=False,
                              export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_skins=True, export_extras=True, export_morph=True, export_morph_normal=False, export_def_bones=False, export_lights=False, export_cameras=False)


if __name__ == '__main__':
    main()
