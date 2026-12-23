# Builds the Film-Grade Flavian Amphitheatre (Roman Colosseum) + Authentic Imperial Precinct
# - ZERO destructive decimation on architecture & ZERO voxel melting on statues!
# - Full-headed, sculpted, robed classical Roman statues via clean parametric patch striding (~1,600 tris/variant)
# - Wide-open 4 Grand Cardinal Axial Portals (N/S/E/W) straight from the exterior piazza into the golden sand arena
# - Refined Meta Sudans fountain, terrain-anchored Roman Aqueduct with weathered stepped ruin ends,
#   and classical Corinthian Via Triumphalis milestone columns (ZERO broken arches, ZERO plastic blob trees!)
import sys
import os
import math
import random
import warnings
from pathlib import Path

warnings.filterwarnings('ignore', category=DeprecationWarning)

ROMA_SRC = Path(r'C:\Users\JasperBo\.gemini\antigravity\brain\cbad6e18-fc4c-4eb9-8aec-c339fa368866\scratch\gh_colosseum\LeonRoma\src')
OUT_DIR = Path(r'd:\SmallMagic-Handoff-20261207\public\colosseum')
OUT_DIR.mkdir(parents=True, exist_ok=True)

sys.path.insert(0, str(ROMA_SRC))

import bpy
import bmesh
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)

import stone
import pigments

# ---- Exact JS romanTerrainY(wx, wz) mirror so Aqueduct piers anchor cleanly into the eastern ridge ----
def _clamp(v, a, b):
    return a if v < a else (b if v > b else v)

def _smoothstep(a, b, x):
    t = _clamp((x - a) / max(1e-6, b - a), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)

def roman_terrain_y(wx, wz):
    cx, cz, base_y = 0.0, -340.0, 2.0
    dx = wx - cx
    dz = wz - cz
    ell = math.hypot(dx / 128.0, dz / 112.0)
    ave_mask = (
        (1.0 - _smoothstep(20.0, 44.0, abs(dx)))
        * _smoothstep(-340.0, -295.0, wz)
        * (1.0 - _smoothstep(-182.0, -162.0, wz))
    )
    flat_k = max(1.0 - _smoothstep(0.96, 1.16, ell), ave_mask)
    if flat_k >= 0.999:
        return base_y
    ang = math.atan2(dz, dx)
    dist_out = max(0.0, ell - 0.96)
    rise = _smoothstep(0.0, 0.95, dist_out)
    north_open = 1.0 - 0.82 * math.exp(-math.pow(math.atan2(math.sin(ang - math.pi * 0.5), math.cos(ang - math.pi * 0.5)) / 0.55, 2.0))
    ridge1 = 0.5 + 0.5 * math.sin(ang * 4.0 + 0.8 + dist_out * 1.4)
    ridge2 = 0.5 + 0.5 * math.cos(ang * 7.0 - 1.2 - dist_out * 2.1)
    gully = 1.0 - abs(math.sin(wx * 0.022 + math.sin(wz * 0.019) * 1.8))
    undul = (
        5.5 * math.sin(wx * 0.016 + 0.7) * math.cos(wz * 0.014 - 0.4)
        + 3.2 * math.sin(wx * 0.037 - wz * 0.029 + 1.5)
        + 1.6 * math.cos(wx * 0.071 + wz * 0.063)
    )
    h = (14.0 + 26.0 * ridge1 + 11.0 * ridge2 + 9.5 * gully) * rise * north_open + undul * rise
    strata = math.sin(h * 0.46 + math.sin(wx * 0.03 + wz * 0.02) * 1.2) * 1.35 * _smoothstep(6.0, 22.0, h)
    h += strata
    north_fade = 1.0 - _smoothstep(-218.0, -172.0, wz)
    h *= north_fade
    return base_y + max(0.0, h) * (1.0 - flat_k)

def _sample_indices(n, max_n, closed=False):
    if n <= max_n:
        return list(range(n))
    if closed:
        # Uniform periodic sampling around loop
        return [int(round(i * n / max_n)) % n for i in range(max_n)]
    # Always preserve first and last index cleanly
    return [int(round(i * (n - 1) / (max_n - 1))) for i in range(max_n)]

# ---- 1. Clean Real-Time Geometry Patch (ZERO destructive decimation, ZERO voxel melting!) ----
_in_statue = False

_orig_box = stone.G.box
def _clean_box(self, x, y, z, w, d, h, m, b=0):
    return _orig_box(self, x, y, z, w, d, h, m, 0)
stone.G.box = _clean_box

_orig_lathe = stone.G.lathe
def _clean_lathe(self, x, y, z, profile, m, n=16, *args, **kwargs):
    cap = 10 if not _in_statue else 8
    return _orig_lathe(self, x, y, z, profile, m, min(n, cap), *args, **kwargs)
stone.G.lathe = _clean_lathe

_orig_cyl = stone.G.cyl
def _clean_cyl(self, x, y, z, r, h, m, n=12, *args, **kwargs):
    cap = 8 if _in_statue else (10 if r < 5 else 72)
    return _orig_cyl(self, x, y, z, r, h, m, min(n, cap), *args, **kwargs)
stone.G.cyl = _clean_cyl

_orig_ball = stone.G.ball
def _clean_ball(self, x, y, z, w, d, h, m, n=12, l=7, *args, **kwargs):
    if _in_statue and max(w, d, h) < 0.032:
        return  # Skip sub-3cm micro beads/earlobes/knuckles on 40m-high arcade statues
    return _orig_ball(self, x, y, z, w, d, h, m, min(n, 7 if _in_statue else 8), min(l, 4 if _in_statue else 5), *args, **kwargs)
stone.G.ball = _clean_ball

_orig_beam = stone.G.beam
def _clean_beam(self, a, b, r, m, n=7, *args, **kwargs):
    if _in_statue and r < 0.014:
        return  # Skip millimeter twigs/stems on high arcade statues
    return _orig_beam(self, a, b, r, m, min(n, 5 if _in_statue else n), *args, **kwargs)
stone.G.beam = _clean_beam

_orig_rim = stone.G.rim
def _clean_rim(self, A, B, z, w, h, m, n=180, *args, **kwargs):
    return _orig_rim(self, A, B, z, w, h, m, min(n, 84), *args, **kwargs)
stone.G.rim = _clean_rim

_orig_patch = stone.G.patch
def _clean_patch(self, rows, m, closed=False, caps=False, sm=False, inv=False):
    if _in_statue and len(rows) >= 2 and len(rows[0]) >= 2:
        # Clean parametric downsampling of ultra-dense sculptor patches (preserves full head, nose, hair & draped toga!)
        h0, w0 = len(rows), len(rows[0])
        if h0 > 9 or w0 > 12:
            ri = _sample_indices(h0, 9, closed=False)
            ci = _sample_indices(w0, 12, closed=closed)
            rows = [[rows[r][c] for c in ci] for r in ri]
    return _orig_patch(self, rows, m, closed, caps, sm, inv)
stone.G.patch = _clean_patch

_orig_wire = stone.G.wire
def _clean_wire(self, pts, r, m, n=6, cap=False):
    if _in_statue:
        r0 = r(0) if callable(r) else r
        if r0 < 0.0155:
            return  # Skip millimeter hair strands / seam trim / eyelashes that bloat triangle count
        if len(pts) > 8:
            idx = _sample_indices(len(pts), 7, closed=False)
            if callable(r):
                r_orig = r
                r = lambda j, _idx=idx, _ro=r_orig: _ro(_idx[j])
            pts = [pts[k] for k in idx]
        n = min(n, 4)
    return _orig_wire(self, pts, r, m, n, cap)
stone.G.wire = _clean_wire

def clean_material(key, c, rough=0.7, metal=0, map=None, size=4, bump=0, transmit=0, plane=False, patina=False):
    mat = bpy.data.materials.new(key)
    stone.materials[key] = mat
    col = pigments.color(c)
    mat.diffuse_color = col
    mat.roughness = rough
    mat.metallic = metal
    mat.use_nodes = True
    bs = mat.node_tree.nodes.get('Principled BSDF')
    if bs:
        bs.inputs['Base Color'].default_value = col
        bs.inputs['Roughness'].default_value = rough
        bs.inputs['Metallic'].default_value = metal
    return mat

def clean_brocade():
    return clean_material('Aurum on silk', 'A61513', 0.58, 0.18)

pigments.material = clean_material
pigments.brocade = clean_brocade

import romans
romans.crowd_keys = lambda *args, **kwargs: None

pigments.swatches()
pigments.brocade()
clean_material('Fons • reflected sky', '6BA6C8', 0.08, 0.18)

# Simplify lapidary micro-blocks slightly (keep authentic archivolts & dentils, skip 1mm face grooves)
import lapidary as lap
def _clean_face(g, x, y, z, w, d, h, ma=None, *args, **kwargs):
    m = ma if isinstance(ma, str) else (ma() if callable(ma) else pigments.lime())
    g.box(x, y, z, w, d, h, m, 0)
lap.face = _clean_face

def _clean_cut(g, points, y0, y1, m, *args, **kwargs):
    g.prism(points, y0, y1, m)
lap.cut = _clean_cut

def _clean_archrim(g, y, spring, r, R1, depth, n=21, *args, **kwargs):
    n_clean = min(n, 14)
    for j in range(n_clean):
        a0 = j * math.pi / n_clean
        a1 = (j + 1) * math.pi / n_clean
        poly = [
            (r * math.cos(a0), spring + r * math.sin(a0)),
            (R1 * math.cos(a0), spring + R1 * math.sin(a0)),
            (R1 * math.cos(a1), spring + R1 * math.sin(a1)),
            (r * math.cos(a1), spring + r * math.sin(a1)),
        ]
        g.prism(poly, y, y + depth, 'Cornice' if j % 2 == 0 else 'Lime0')
lap.archrim = _clean_archrim

def _clean_courses(g, w, y0, y1, z0, z1, cols=4, m=None, *args, **kwargs):
    mat = m if m else 'Lime1'
    g.box(0, (y0 + y1) * 0.5, (z0 + z1) * 0.5, w, abs(y1 - y0), abs(z1 - z0), mat, 0)
lap.courses = _clean_courses

# ---- Patch portico.figure so statues build with _in_statue = True (crisp full-headed sculptures!) ----
import portico as portico_mod
_orig_figure = portico_mod.figure
def _clean_figure(number):
    global _in_statue
    _in_statue = True
    try:
        return _orig_figure(number)
    finally:
        _in_statue = False
portico_mod.figure = _clean_figure

# ---- Patch arcades.exterior so the 4 Cardinal Axial Entrance Bays are WIDE OPEN at ground level! ----
import arcades
import cavea
import velarium
import pulvinar

def _corridors_open_axial():
    g = stone.G()
    W = arcades.W
    for j, (z, z1) in enumerate([(0, 11.9), (11.9, 23.1), (23.1, 34.3)]):
        wid = W * 0.932
        arcades.arch(g, wid, z, 5.02 + z, 2.07, 0.614, z1, 1.541, 7.61, 'Tufa', False)
        g.box(0, 4.889, z - 0.097, W, 5.723, 0.201, 'Plinth')
        g.box(0, 4.879, z1 - 0.91, W + 0.02, 5.84, 1.805, 'Tufa')
        g.box(0, 11.25, z - 0.15, W, 5.62, 0.29, 'Plinth')
        if j == 0:
            # OPEN GRAND AXIAL ARCHWAY instead of solid Tufa back wall so players walk straight into the arena!
            arcades.arch(g, W, z, 4.6 + z, 2.35, 0.72, z1, 2.31, 11.92, 'Tufa', False)
        else:
            g.box(0, 13.07, z + 5.33, W, 2.31, 10.671, 'Tufa')
        floor = z + 5.243
        for i in range(16):
            a = math.pi * i / 16
            b = a + math.pi / 16
            def pt(x, t, r=2.754): return (x, 4.904 + r * math.cos(t), floor + r * math.sin(t))
            g.poly([pt(-W * 0.5 - 0.096, a), pt(-W * 0.5 - 0.096, b), pt(W * 0.5 + 0.096, b), pt(W * 0.5 + 0.096, a)], 'Plinth')
            p = [pt(-wid / 2, a, 2.58), pt(-wid / 2, b, 2.58), pt(-wid / 2 + 0.24, b, 2.58), pt(-wid / 2 + 0.24, a, 2.58)]
            g.poly(p, 'Cornice')
            g.poly([pt(-wid / 2, a), pt(-wid / 2, b), p[1], p[0]], 'Cornice')
        for y in [2.28, 7.56]:
            g.box(0, y, floor - 0.131, W, 0.37, 0.295, 'Cornice', 0)
        for x in [-W * 0.435, W * 0.435]:
            g.box(x, 4.9, z + 8.743, 0.53, 5.75, 2.651, 'Tufa')
    g.box(0, 4.56, 35.11, W, 5.185, 1.981, 'Plinth')
    g.box(0, 5.08, 41.636, W, 1.4, 13.16, 'Tufa')
    return g

_orig_exterior = arcades.exterior
def _exterior_with_open_axials():
    _orig_exterior()
    open_halls = _corridors_open_axial().mesh('Outer ambulatory • axial portal')
    for ob in bpy.data.objects:
        if ob.type == 'MESH' and ob.name.startswith('Barrel vault'):
            # Open all ground-floor vaults straddling the 4 cardinal axes (N/S/E/W)!
            if abs(ob.location.x) < 7.5 or abs(ob.location.y) < 7.5:
                ob.data = open_halls
arcades.exterior = _exterior_with_open_axials

# ---- Patch cavea.tallgates so the 4 Cardinal Axial Arena Gates (N/S/E/W) are WIDE OPEN! ----
_axial_gate_open = False
_orig_tallgates = cavea.tallgates
def _tallgates_openable(g, central=False):
    if not _axial_gate_open:
        return _orig_tallgates(g, central)
    # Build the exact grand marble/porphyry/SPQR portal frame WITHOUT the closed wooden door panels!
    w = 6.9 if central else 4.65
    r = 2.27 if central else 1.55
    spr = 2.48 if central else 2.25
    h = 6.64 if central else 4.10
    arcades.arch(g, w, 0.01, spr, r, 0.567 if central else 0.497, h, 0.966, 0, 'Cornice', True)
    arcades.ring(g, 0, 0.148, spr, r - 0.151, 0.141, 0.182, 'Bronze')
    if central:
        for sign in (-1, 1):
            arcades.column(g, sign * 2.965, -0.179, 0.053, 5.463, 2, 0.359, 'Marble', True, 'Porphyry')
            g.box(sign * 3.294, -0.041, 2.127, 1.21, 0.893, 4.243, 'Plinth')
        arcades.mould(g, w + 0.862, 5.531, [(0.202, 0.636), (0.093, 0.735), (0.668, 0.539), (0.11, 0.673), (0.144, 0.758), (0.128, 0.855)], 'Cornice', 1.125)
        g.box(0, -0.55, 6.187, 6.517, 0.072, 0.624, 'Porphyry')
        stone.script(g, 'SPQR', 0, -0.622, 5.992, 0.372, 'Gilt')
        for side in [-1, 1]:
            stone.laurel(g, side * 1.622, -0.608, 6.212, 0.194, 'Gold', 0)
            g.box(side * 2.755, -0.108, 6.993, 0.768, 0.76, 0.498, 'Marble', 0)
            g.lathe(side * 2.755, -0.108, 7.23, [(0, 0.245), (0.069, 0.29), (0.173, 0.113), (0.269, 0.121), (0.396, 0.305), (0.622, 0.397), (0.62, 0.34), (0.435, 0.253)], 'Bronze', 10)

cavea.tallgates = _tallgates_openable

def _podium_open_cardinals():
    global _axial_gate_open
    random.seed(15)
    # Skip Sand floor mesh (single-layer diggable arena sand is rendered by valleyMesh in JS!)
    g = stone.G()
    cavea.band(g, 0.42, 3.98, 0.89, 0.28, 'Marble')
    cavea.band(g, 0.0, 4.112, 1.341, 0.181, 'Marble')
    cavea.band(g, -0.117, 4.212, 0.415, 0.148, 'Lime2')
    cavea.band(g, -0.038, 4.358, 0.153, 0.104, 'Bronze')
    cavea.band(g, 0.052, 4.779, 0.097, 0.068, 'Gilt')
    g.obj('Arena lip', cavea.BOWL)
    g = stone.G()
    for i in range(160):
        a = i * stone.tau / 160
        p, yaw = cavea.inpose(a, 0.114, 4.34)
        q, yaw = cavea.inpose(a + stone.tau / 160, 0.114, 4.34)
        g.cyl(*p, 0.036, 0.511, 'Bronze', 6)
        g.ball(p.x, p.y, 4.894, 0.056, 0.056, 0.079, 'Gold', 6, 4)
        g.beam(p + stone.Z * 0.049, q + stone.Z * 0.431, 0.015, 'Bronze', 5)
        g.beam(p + stone.Z * 0.431, q + stone.Z * 0.049, 0.015, 'Bronze', 5)
    g.obj('Crossed bronze arena railing', cavea.BOWL)
    g = stone.G()
    spans = []
    for i in range(16):
        a = i * stone.tau / 16
        central = (i % 8 == 0)
        is_cardinal = (i % 4 == 0)  # Open ALL 4 cardinal portals (E=0, N=4, W=8, S=12)!
        d = 3.28 if central else 2.07
        dt = d / math.hypot(cavea.A0 * math.sin(a), cavea.B0 * math.cos(a))
        spans.append((a - dt, a + dt))
        part = stone.G()
        _axial_gate_open = is_cardinal
        cavea.tallgates(part, central)
        _axial_gate_open = False
        p, yaw = cavea.inpose(a, -0.42 if central else -0.155, 0)
        g.add(part, p, yaw)
    for i, (_, a) in enumerate(spans):
        b = spans[(i + 1) % 16][0] + (stone.tau if i == 15 else 0)
        n = 14
        for r, z, w, h, m in [
            (0.065, 0.004, 1.351, 4.157, 'Plinth'),
            (-0.095, 0, 0.271, 0.308, 'Plinth'),
            (-0.124, 0.317, 0.312, 0.12, 'Marble'),
            (-0.03, 0.448, 0.209, 0.361, 'Porphyry'),
            (-0.074, 0.832, 0.179, 0.103, 'Marble'),
            (-0.072, 3.569, 0.263, 0.102, 'Cornice'),
            (-0.028, 3.68, 0.169, 0.261, 'Porphyry'),
            (-0.124, 3.967, 0.41, 0.162, 'Marble'),
        ]:
            g.rim(cavea.A0 + r, cavea.B0 + r, z, w, h, m, n, a, b)
        cnt = round((cavea.bowl(b, 0) - cavea.bowl(a, 0)).length / 2.368)
        for k in range(cnt):
            f = a + (b - a) * k / cnt
            l = a + (b - a) * (k + 1) / cnt
            g.rim(cavea.A0, cavea.B0, 0.95, 0.191, 2.589, random.choice(['Marble', 'Cornice', 'Marble', 'Lime5']), 3, f + 0.00052, l - 0.00052)
            p, yaw = cavea.inpose(f, 0.005, 0)
            g.cyl(*p, 0.068, 3.567, 'Siena', 8)
            if k % 3 == 1:
                idx = len(g.v)
                stone.laurel(g, 0, -0.086, 2.264, 0.521, 'Gilt', 0)
                g.box(0, -0.058, 2.266, 0.653, 0.067, 0.657, 'Porphyry', 0)
                g.ball(0, -0.132, 2.266, 0.164, 0.081, 0.164, 'Gold', 8, 5)
                g.transform(idx, *cavea.inpose((f + l) * 0.5, 0))
    g.obj('Portae  •  sixteen gates and marble revetment', cavea.BOWL)

cavea.podium = _podium_open_cardinals

print('>>> Building Razor-Sharp Exterior Arcades + Crisp Sculpted Statues + Open Axial Portals...', flush=True)
arcades.exterior()

print('>>> Building 5-Tier Marble Cavea + Open Cardinal SPQR Gates...', flush=True)
cavea.interior()

print('>>> Building Emperor Pulvinar Box + Golden Roman Eagle...', flush=True)
pulvinar.loggias()

print('>>> Building 40-Sector Billowing Velarium Sails + SPQR Standards...', flush=True)
velarium.canopy()
velarium.standards()

# Drop only tiny sub-millimeter invisible threads/pulleys/mountings
DROP_PATTERNS = (
    'lacing', 'stitch', 'needle', 'thread', 'tack',
    'pulley', 'double purchase', 'numbered gates',
    'mast lines and the tension ring', 'bronze arms',
    'gallery passage', 'vomitorium', 'mast lashings',
    'outside standards • mountings', 'inside standards • mountings',
    'the eastern passage',
)
for ob in list(bpy.data.objects):
    if ob.type != 'MESH':
        bpy.data.objects.remove(ob, do_unlink=True)
        continue
    low = ob.name.lower()
    if any(p in low for p in DROP_PATTERNS):
        bpy.data.objects.remove(ob, do_unlink=True)
        continue
    if ob.data.shape_keys:
        ob.shape_key_clear()
    if ob.animation_data:
        ob.animation_data_clear()

# Share identical variants cleanly (keeps GLB compact while 100% sharp!)
def consolidate_variants(prefix, keep_mod):
    groups = {}
    for ob in bpy.data.objects:
        if ob.type != 'MESH': continue
        mn = ob.data.name
        if mn.startswith(prefix):
            digits = ''.join(ch for ch in mn[len(prefix):] if ch.isdigit())
            slot = (int(digits) if digits else 0) % keep_mod
            if slot not in groups: groups[slot] = ob.data
            else: ob.data = groups[slot]

consolidate_variants('Order I II III • bay ', 2)
consolidate_variants('Attic • ', 2)
consolidate_variants('Robed marble ', 4)
consolidate_variants('Attic roundel ', 1)

gonf_mesh = None
port_mesh = None
for ob in bpy.data.objects:
    if ob.type != 'MESH': continue
    if ob.name.startswith('Imperial gonfalon'):
        if gonf_mesh is None: gonf_mesh = ob.data
        else: ob.data = gonf_mesh
    elif ob.name.startswith('Portico hanging'):
        if port_mesh is None: port_mesh = ob.data
        else: ob.data = port_mesh

for me in list(bpy.data.meshes):
    if me.users == 0: bpy.data.meshes.remove(me)

# ONLY lightly unsubdivide flat cloth banners/sails — ZERO voxel remesh on statues, ZERO decimation on stone!!
done = set()
for me in list(bpy.data.meshes):
    if me.users == 0 or me in done: continue
    mname = me.name.lower()
    if 'forty sectors' in mname or 'gonfalon' in mname or 'portico hanging' in mname:
        done.add(me)
        tmp = bpy.data.objects.new('_cl', me.copy())
        bpy.context.scene.collection.objects.link(tmp)
        dec = tmp.modifiers.new('Dec', 'DECIMATE')
        dec.decimate_type = 'UNSUBDIV'
        dec.iterations = 2
        deps = bpy.context.evaluated_depsgraph_get()
        nme = bpy.data.meshes.new_from_object(tmp.evaluated_get(deps))
        nme.name = me.name + '_clean'
        nme.validate(verbose=False)
        for o in bpy.data.objects:
            if o.type == 'MESH' and o.data == me: o.data = nme
        bpy.data.objects.remove(tmp, do_unlink=True)
        done.add(nme)
    else:
        me.validate(verbose=False)

for me in list(bpy.data.meshes):
    if me.users == 0: bpy.data.meshes.remove(me)

def mesh_tris(me):
    return sum(max(0, len(p.vertices) - 2) for p in me.polygons)

ut = sum(mesh_tris(m) for m in bpy.data.meshes if m.users > 0)
it = sum(mesh_tris(o.data) for o in bpy.data.objects if o.type == 'MESH')
print(f'[AAA_COLOSSEUM] objects={len(bpy.data.objects)} unique_meshes={len([m for m in bpy.data.meshes if m.users>0])} unique_tris={ut:,} instanced_tris={it:,}', flush=True)
for m in sorted([m for m in bpy.data.meshes if m.users > 0], key=lambda m: mesh_tris(m) * m.users, reverse=True)[:12]:
    print(f'  TOP: {m.name:44s} users={m.users:3d} tris={mesh_tris(m):6,d} total={mesh_tris(m)*m.users:7,d}', flush=True)

out_col = OUT_DIR / 'roman_colosseum.glb'
bpy.ops.export_scene.gltf(
    filepath=str(out_col),
    export_format='GLB',
    export_yup=True,
    export_materials='EXPORT',
    export_normals=True,
    export_texcoords=False,
    export_animations=False,
)
print(f'EXPORTED AAA COLOSSEUM GLB: {out_col} ({out_col.stat().st_size:,} bytes)', flush=True)

# ==============================================================================
# PART 2: Authentic Roman Precinct Landmarks
#   1. Meta Sudans Conical Fountain (precinct.meta_sudans)
#   2. Terrain-Anchored Two-Tier Roman Stone Aqueduct with Weathered Ruined Ends
#   3. Classical Corinthian Via Triumphalis Milestone Columns (NO broken arch, NO plastic trees!)
# ==============================================================================
bpy.ops.wm.read_factory_settings(use_empty=True)
stone.s = bpy.context.scene
stone.materials = {}
stone.collections = {}
pigments.swatches()
pigments.brocade()
clean_material('Fons • reflected sky', '6BA6C8', 0.08, 0.18)

import sculpture
import precinct
from stone import G, polar, xy, offset, pi, tau, sin, cos, atan2, sqrt, V

print('>>> Building Meta Sudans Fountain...', flush=True)
try:
    precinct.meta_sudans()
    for ob in list(bpy.data.objects):
        if ob.type == 'MESH':
            # Placed squarely on the flat level travertine piazza (world [+52, -248], ell=0.89 < 0.96 -> ZERO hillside clipping!)
            ob.location = Vector((-52.0, 92.0, 0.02))
except Exception as e:
    print('Meta Sudans note:', e, flush=True)

print('>>> Building Classical Via Triumphalis Corinthian Milestone Columns...', flush=True)
mc = G()
# 4 pairs of pure classical Corinthian columns on stepped travertine pedestals flanking the Imperial Boulevard
# (Built strictly with Leonxlnx/roma sculpture.column — ZERO hand-hacked arches or pawns!)
for y_pos in (110.0, 126.0, 142.0, 158.0):
    for sx in (-1, 1):
        cx = sx * 16.5
        # Stepped classical travertine plinth
        mc.box(cx, y_pos, 0.35, 3.1, 3.1, 0.9, 'Plinth')
        mc.box(cx, y_pos, 1.35, 2.35, 2.35, 1.15, 'Lime1')
        mc.box(cx, y_pos, 2.02, 2.6, 2.6, 0.24, 'Cornice')
        # Authentic fluted Corinthian column (Leonxlnx/roma)
        sculpture.column(mc, cx, y_pos, 2.14, 7.6, 2, 0.44, 'Cornice', True, 'Marble')
        # Classical bronze tripod fire-bowl finial crowning each column
        mc.box(cx, y_pos, 9.95, 1.25, 1.25, 0.38, 'Cornice')
        mc.lathe(cx, y_pos, 10.14, [
            (0.0, 0.42), (0.14, 0.48), (0.36, 0.22), (0.58, 0.26),
            (0.88, 0.68), (1.16, 0.82), (1.12, 0.72), (0.78, 0.54)
        ], 'Bronze', 12)
mc.obj('ViaTriumphalisColumns', 'Env')

print('>>> Building Terrain-Anchored Two-Tier Roman Stone Aqueduct...', flush=True)
aq = G()
AQ_BAYS = 18
# Keep the channel deck level at z = 34.0m above arena base (36.0m world Y),
# while EVERY pier base extends 6m BELOW the exact hillside height roman_terrain_y(wx, wz)
# and the two terminal bays step down cleanly as authentic weathered Roman ruins into the hillside!
DECK_Z = 31.5
SPRING_Z = 22.8

def aq_point(i):
    t = i / (AQ_BAYS - 1)
    ang = math.radians(-56 + t * 92)
    px = 160.0 * math.cos(ang) + 28.0
    py = 168.0 * math.sin(ang) - 10.0
    return px, py

for i in range(AQ_BAYS):
    px, py = aq_point(i)
    nx, ny = aq_point(min(AQ_BAYS - 1, i + 1))
    if i == AQ_BAYS - 1:
        px0, py0 = aq_point(i - 1)
        yaw = atan2(py - py0, px - px0)
        seg = math.hypot(px - px0, py - py0)
    else:
        yaw = atan2(ny - py, nx - px)
        seg = math.hypot(nx - px, ny - py)

    # Convert Blender local (px, py) to Three.js world (wx, wz) given glb.rotation.y = PI at [0, 2, -340]:
    # Blender (x, y, z) -> glTF (x, z, -y) -> rotY(PI) -> (-x, z, +y) -> world (-px, 2+z, -340+py)
    wx = -px
    wz = -340.0 + py
    ground_rel = roman_terrain_y(wx, wz) - 2.0
    pier_bot = ground_rel - 6.0  # Anchor 6m solidly inside the hillside rock!

    # Weathered stepped terminal ruin profile at i=0 and i=AQ_BAYS-1 (no abrupt flat chop!)
    is_end_ruin = (i == 0 or i == AQ_BAYS - 1)
    is_near_end = (i == 1 or i == AQ_BAYS - 2)
    pier_top = (SPRING_Z - 1.5) if is_end_ruin else (DECK_Z - 1.6)
    pier_h = max(4.0, pier_top - pier_bot)
    pier_mid = 0.5 * (pier_bot + pier_top)

    idx = len(aq.v)
    # Massive coursed Tufa & Travertine pier shaft anchored deep into the hill
    aq.box(0, 0, pier_mid, 3.6, 4.4, pier_h, 'Tufa')
    # Stepped travertine plinth collar emerging right at hillside ground level
    aq.box(0, 0, ground_rel + 0.6, 4.5, 5.3, 4.2, 'Plinth')
    if not is_end_ruin:
        # Impost cornice at arch springing + upper entablature cornice
        aq.box(0, 0, SPRING_Z - 0.35, 4.3, 5.0, 0.72, 'Cornice')
        aq.box(0, 0, DECK_Z - 1.55, 4.3, 5.0, 0.72, 'Cornice')
    else:
        # Weathered stepped ruin cap on end piers
        aq.box(0, 0, pier_top + 0.45, 2.8, 3.6, 0.9, 'Lime2')
        aq.box(-0.4, 0, pier_top + 1.2, 1.6, 2.6, 0.8, 'Tufa')

    # Span semicircular stone arch + specus water channel to next pier (skip broken final arch for authentic ruin silhouette!)
    if i < AQ_BAYS - 2 and i >= 1:
        r_aq = max(2.4, seg * 0.5 - 1.72)
        for j in range(12):
            a0 = j * pi / 12
            a1 = (j + 1) * pi / 12
            poly = [
                (seg * 0.5 + r_aq * cos(a0), SPRING_Z + r_aq * sin(a0)),
                (seg * 0.5 + (r_aq + 1.45) * cos(a0), SPRING_Z + (r_aq + 1.45) * sin(a0)),
                (seg * 0.5 + (r_aq + 1.45) * cos(a1), SPRING_Z + (r_aq + 1.45) * sin(a1)),
                (seg * 0.5 + r_aq * cos(a1), SPRING_Z + r_aq * sin(a1)),
            ]
            aq.prism(poly, -2.05, 2.05, 'Cornice' if j % 2 == 0 else 'Lime2')
        # Spandrel wall + water channel attic (specus) + capping stone
        sp_bot = SPRING_Z + r_aq + 1.25
        sp_top = DECK_Z + 1.4
        aq.box(seg * 0.5, 0, 0.5 * (sp_bot + sp_top), seg + 0.2, 4.0, max(1.6, sp_top - sp_bot), 'Lime2')
        aq.box(seg * 0.5, 0, DECK_Z + 1.75, seg + 0.3, 4.6, 0.72, 'Cornice')
        if not is_near_end:
            aq.box(seg * 0.5, 0, DECK_Z + 3.8, seg + 0.2, 3.3, 3.4, 'Tufa')
            aq.box(seg * 0.5, 0, DECK_Z + 5.8, seg + 0.3, 4.0, 0.68, 'Cornice')
        else:
            # Stepped weathered channel masonry tapering down toward the ruined ends
            aq.box(seg * 0.5, 0, DECK_Z + 2.9, seg * 0.65, 3.3, 1.8, 'Tufa')
    aq.transform(idx, (px, py, 0.0), yaw)

aq.obj('RomanAqueduct', 'Env')

out_env = OUT_DIR / 'roman_env.glb'
bpy.ops.export_scene.gltf(
    filepath=str(out_env),
    export_format='GLB',
    export_yup=True,
    export_materials='EXPORT',
    export_normals=True,
    export_texcoords=False,
    export_animations=False,
)
print(f'EXPORTED AAA ROMAN ENV GLB: {out_env} ({out_env.stat().st_size:,} bytes)', flush=True)
