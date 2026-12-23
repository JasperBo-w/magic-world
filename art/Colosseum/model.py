import bpy
import bmesh
from mathutils import Vector as V, Matrix
from math import sin, cos, pi, tau, atan2, hypot
from pathlib import Path

# =============================================================================
# 1:1 Monumental Classical Roman Colosseum (Flavian Amphitheatre)
# Outer Elliptical Footprint: 188m x 156m (Rx = 94m, Ry = 78m), Height = 44m
# Inner Open Sand Battle Arena: 112m x 84m (Rx = 56m, Ry = 42m)
# 48 Radial Classical Bays x 3 Semicircular Arch Stories + Corinthian Attic
# + 48 Velarium Awning Masts & Crimson Sails + 4-Tier Sloped Spectator Cavea
# + 16 Radial Staircases + Imperial Emperor's Box + 4 Axial Triumphal Gates
# + Sunken Hypogeum Grate + 16 Bronze Tripod Braziers
#
# Built procedurally in Blender 5.3.1 and exported to public/colosseum/roman_colosseum.glb
# =============================================================================

base = Path(__file__).resolve().parent
root = base.parents[1]
out_glb = root / 'public' / 'colosseum' / 'roman_colosseum.glb'
out_glb.parent.mkdir(parents=True, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
bpy.context.preferences.filepaths.save_version = 0

# ---- Materials (warm Classical Roman Travertine, Marble, Terracotta, Bronze & Imperial Crimson) ----
MAT_DEFS = [
    ('TravertineLight', 'dfd0b4', 0.04, 0.78, 0.0),   # 0: sunlit warm Roman limestone
    ('TravertineMid',   'c4ae8c', 0.04, 0.84, 0.0),   # 1: weathered facade piers & pilasters
    ('TravertineDark',  '9a8466', 0.05, 0.88, 0.0),   # 2: recessed arch soffits, inner shadows
    ('CarraraMarble',   'ede4d4', 0.06, 0.45, 0.0),   # 3: podium wall, Emperor's box, balustrades
    ('RomanBrick',      'a66a50', 0.04, 0.86, 0.0),   # 4: vaulted radial corridors & inner walls
    ('ArenaSand',       'd9bc82', 0.02, 0.94, 0.0),   # 5: golden-ochre battle arena sand
    ('ImperialCrimson', '9e1b22', 0.05, 0.68, 0.0),   # 6: Velarium awning sails & imperial banners
    ('ImperialGold',    'd6aa4a', 0.78, 0.30, 0.0),   # 7: gilded trim, eagle inlay, mast finials
    ('AgedBronze',      '6e5232', 0.72, 0.42, 0.0),   # 8: braziers, hypogeum grates
    ('DarkIron',        '29272e', 0.65, 0.48, 0.0),   # 9: axial portcullis gates & dark vomitoria
    ('CedarTimber',     '6e492e', 0.03, 0.80, 0.0),   # 10: Velarium timber masts & arena planks
    ('BrazierGlow',     'ff7a1c', 0.00, 0.30, 3.2),   # 11: glowing embers inside bronze braziers
]

MATS = {}
for idx, (name, hexcol, met, rough, emit) in enumerate(MAT_DEFS):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    c = tuple((int(hexcol[j:j + 2], 16) / 255.0) ** 2.2 for j in (0, 2, 4)) + (1.0,)
    m.diffuse_color = c
    bsdf = m.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = c
    bsdf.inputs['Metallic'].default_value = met
    bsdf.inputs['Roughness'].default_value = rough
    if emit > 0:
        bsdf.inputs['Emission Color'].default_value = c
        bsdf.inputs['Emission Strength'].default_value = emit
    MATS[idx] = m


class MeshCollector:
    """Fast bmesh-free polygon collector grouped by object for clean GLB export."""
    def __init__(self, name):
        self.name = name
        self.verts = []
        self.faces = []
        self.mids = []

    def add_quad(self, a, b, c, d, mat):
        n = len(self.verts)
        self.verts.extend([a, b, c, d])
        self.faces.append((n, n + 1, n + 2, n + 3))
        self.mids.append(mat)

    def add_box_local(self, center, size, rot_z=0.0, mat=0):
        hx, hy, hz = size[0] * 0.5, size[1] * 0.5, size[2] * 0.5
        ca, sa = cos(rot_z), sin(rot_z)
        cx, cy, cz = center
        pts = []
        for sx in (-1, 1):
            for sy in (-1, 1):
                for sz in (-1, 1):
                    lx, ly, lz = sx * hx, sy * hy, sz * hz
                    pts.append((cx + lx * ca - ly * sa, cy + lx * sa + ly * ca, cz + lz))
        # 6 outward faces
        idx_map = [
            (0, 2, 6, 4),  # -z
            (1, 5, 7, 3),  # +z
            (0, 4, 5, 1),  # -y
            (2, 3, 7, 6),  # +y
            (0, 1, 3, 2),  # -x
            (4, 6, 7, 5),  # +x
        ]
        n = len(self.verts)
        self.verts.extend(pts)
        for f in idx_map:
            self.faces.append((n + f[0], n + f[1], n + f[2], n + f[3]))
            self.mids.append(mat)

    def add_prism_strip(self, p0_in, p1_in, p0_out, p1_out, z0, z1, mat=0, mat_top=None, mat_inner=None):
        """Extruded trapezoidal radial block between inner/outer arc edges."""
        mt = mat if mat_top is None else mat_top
        mi = mat if mat_inner is None else mat_inner
        v = [
            (p0_in[0],  p0_in[1],  z0),  # 0
            (p1_in[0],  p1_in[1],  z0),  # 1
            (p1_out[0], p1_out[1], z0),  # 2
            (p0_out[0], p0_out[1], z0),  # 3
            (p0_in[0],  p0_in[1],  z1),  # 4
            (p1_in[0],  p1_in[1],  z1),  # 5
            (p1_out[0], p1_out[1], z1),  # 6
            (p0_out[0], p0_out[1], z1),  # 7
        ]
        n = len(self.verts)
        self.verts.extend(v)
        # Top, Bottom, Outer, Inner, Side0, Side1
        fdefs = [
            ((4, 5, 6, 7), mt),
            ((0, 3, 2, 1), mat),
            ((3, 7, 6, 2), mat),
            ((0, 1, 5, 4), mi),
            ((0, 4, 7, 3), mat),
            ((1, 2, 6, 5), mat),
        ]
        for f, fm in fdefs:
            self.faces.append((n + f[0], n + f[1], n + f[2], n + f[3]))
            self.mids.append(fm)

    def add_cylinder(self, cx, cy, z0, z1, r0, r1, segs=10, mat=0):
        n = len(self.verts)
        for j, (z, r) in enumerate([(z0, r0), (z1, r1)]):
            for i in range(segs):
                a = (i / segs) * tau
                self.verts.append((cx + cos(a) * r, cy + sin(a) * r, z))
        for i in range(segs):
            i1 = (i + 1) % segs
            self.faces.append((n + i, n + i1, n + segs + i1, n + segs + i))
            self.mids.append(mat)
        # Top cap
        self.faces.append(tuple(n + segs + i for i in range(segs)))
        self.mids.append(mat)

    def build_object(self):
        me = bpy.data.meshes.new(self.name)
        me.from_pydata(self.verts, [], self.faces)
        used = sorted(set(self.mids))
        for k in used:
            me.materials.append(MATS[k])
        remap = {k: i for i, k in enumerate(used)}
        for poly, m_id in zip(me.polygons, self.mids):
            poly.material_index = remap[m_id]
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        bm.to_mesh(me)
        bm.free()
        ob = bpy.data.objects.new(self.name, me)
        sc.collection.objects.link(ob)
        return ob


# =============================================================================
# ELLIPSE PARAMETRIC HELPERS (Blender Z-up; Three.js Y-up via GLB exporter!)
# Note: In Blender (+X = East, +Y = North = Three.js -Z, +Z = Up = Three.js +Y)
# =============================================================================
RX_OUT, RY_OUT = 94.0, 78.0      # Outer facade 188m x 156m!
RX_IN,  RY_IN  = 56.0, 42.0      # Inner sand arena 112m x 84m!
BAYS = 48                        # 48 classical Roman arcade bays!
ARCH_SEGS = 8                    # Smooth semicircular Roman arches!

def ept(a, rx, ry):
    return (cos(a) * rx, sin(a) * ry)

def enorm(a, rx, ry):
    nx, ny = cos(a) / rx, sin(a) / ry
    l = hypot(nx, ny) or 1.0
    return (nx / l, ny / l)

def lerp2(p, q, t):
    return (p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t)

# Four Grand Axial Gate Bays: indices closest to angles 0, pi/2, pi, 3*pi/2 (E, N, W, S)
GATE_BAYS = {0, 11, 12, 23, 24, 35, 36, 47}
# Keep 1 single wide gate bay per cardinal direction (4 grand gateways: E=0, N=12, W=24, S=36)
AXIAL_GATES = {0, 12, 24, 36}

# =============================================================================
# 1. OUTER 4-STORY MONUMENTAL ROMAN FACADE (48 Bays x 4 Stories = 44m Tall!)
# =============================================================================
facade = MeshCollector('ColosseumFacade')

# Continuous stepped travertine foundation stylobate (0 -> 1.2m)
for i in range(BAYS):
    a0 = (i / BAYS) * tau
    a1 = ((i + 1) / BAYS) * tau
    facade.add_prism_strip(
        ept(a0, RX_OUT - 7.5, RY_OUT - 7.5), ept(a1, RX_OUT - 7.5, RY_OUT - 7.5),
        ept(a0, RX_OUT + 2.6, RY_OUT + 2.6), ept(a1, RX_OUT + 2.6, RY_OUT + 2.6),
        -1.5, 0.5, mat=1, mat_top=0
    )
    facade.add_prism_strip(
        ept(a0, RX_OUT - 6.8, RY_OUT - 6.8), ept(a1, RX_OUT - 6.8, RY_OUT - 6.8),
        ept(a0, RX_OUT + 1.4, RY_OUT + 1.4), ept(a1, RX_OUT + 1.4, RY_OUT + 1.4),
        0.5, 1.2, mat=0, mat_top=0
    )

STORIES = [
    # (z_base, z_top, arch_spring_h, arch_r_frac, col_r, has_balustrade)
    (1.2,  11.4, 6.2, 0.34, 0.62, False),  # Story 1: Doric Ground Arcade
    (11.4, 21.8, 6.1, 0.33, 0.56, True),   # Story 2: Ionic Arcade + Balustrade
    (21.8, 32.0, 6.0, 0.32, 0.50, True),   # Story 3: Corinthian Arcade + Balustrade
]

for s_idx, (z0, z1, spring_h, arch_rf, col_r, has_bal) in enumerate(STORIES):
    wall_thick = 3.2 - s_idx * 0.25
    rx_i, ry_i = RX_OUT - wall_thick, RY_OUT - wall_thick
    z_entab = z1 - 1.55  # heavy Roman entablature cornice height
    z_spring = z0 + spring_h

    for i in range(BAYS):
        a0 = (i / BAYS) * tau
        a1 = ((i + 1) / BAYS) * tau
        am = 0.5 * (a0 + a1)
        is_gate = (i in AXIAL_GATES) and (s_idx == 0)

        p0_o, p1_o = ept(a0, RX_OUT, RY_OUT), ept(a1, RX_OUT, RY_OUT)
        p0_i, p1_i = ept(a0, rx_i, ry_i),     ept(a1, rx_i, ry_i)

        # Pier widths on left/right of the semicircular arch opening
        pier_u = 0.16 if is_gate else 0.21
        pl_o = lerp2(p0_o, p1_o, pier_u)
        pr_o = lerp2(p0_o, p1_o, 1.0 - pier_u)
        pl_i = lerp2(p0_i, p1_i, pier_u)
        pr_i = lerp2(p0_i, p1_i, 1.0 - pier_u)

        # Left & Right structural masonry piers (z0 -> z_entab)
        facade.add_prism_strip(p0_i, pl_i, p0_o, pl_o, z0, z_entab, mat=0 if s_idx == 0 else 1, mat_inner=2)
        facade.add_prism_strip(pr_i, p1_i, pr_o, p1_o, z0, z_entab, mat=0 if s_idx == 0 else 1, mat_inner=2)

        # True Semicircular Roman Arch Spandrel (built from ARCH_SEGS radial voussoir wedges!)
        arch_span = hypot(pr_o[0] - pl_o[0], pr_o[1] - pl_o[1])
        arch_r = min(arch_span * 0.5, z_entab - z_spring - 0.55)
        for k in range(ARCH_SEGS):
            th0 = pi * (1.0 - k / ARCH_SEGS)
            th1 = pi * (1.0 - (k + 1) / ARCH_SEGS)
            u0 = 0.5 + 0.5 * cos(th0)
            u1 = 0.5 + 0.5 * cos(th1)
            za = z_spring + sin(th0) * arch_r
            zb = z_spring + sin(th1) * arch_r
            q0_o = lerp2(pl_o, pr_o, u0)
            q1_o = lerp2(pl_o, pr_o, u1)
            q0_i = lerp2(pl_i, pr_i, u0)
            q1_i = lerp2(pl_i, pr_i, u1)
            # Spandrel trapezoid from arch curve up to entablature!
            v = [
                (q0_i[0], q0_i[1], za),
                (q1_i[0], q1_i[1], zb),
                (q1_o[0], q1_o[1], zb),
                (q0_o[0], q0_o[1], za),
                (q0_i[0], q0_i[1], z_entab),
                (q1_i[0], q1_i[1], z_entab),
                (q1_o[0], q1_o[1], z_entab),
                (q0_o[0], q0_o[1], z_entab),
            ]
            n = len(facade.verts)
            facade.verts.extend(v)
            spandrel_mat = 0 if (k == ARCH_SEGS // 2 - 1 or k == ARCH_SEGS // 2) else 1
            for f, fm in [
                ((3, 7, 6, 2), spandrel_mat),  # outer facade spandrel
                ((0, 1, 5, 4), 2),             # inner gallery face
                ((0, 3, 2, 1), 2),             # curved arch soffit underside!
                ((4, 5, 6, 7), 0),             # top under cornice
            ]:
                facade.faces.append((n + f[0], n + f[1], n + f[2], n + f[3]))
                facade.mids.append(fm)

        # Classical balustrade parapet inside Story 2 & 3 archways
        if has_bal:
            facade.add_prism_strip(pl_i, pr_i, pl_o, pr_o, z0, z0 + 1.35, mat=3, mat_top=3, mat_inner=2)

        # Engaged Classical Half-Column (Doric/Ionic/Corinthian) on pier seam a0!
        nx, ny = enorm(a0, RX_OUT, RY_OUT)
        col_x = p0_o[0] + nx * (col_r * 0.45)
        col_y = p0_o[1] + ny * (col_r * 0.45)
        # Base plinth + fluted shaft + capital
        facade.add_cylinder(col_x, col_y, z0, z0 + 0.75, col_r * 1.28, col_r * 1.15, segs=8, mat=3)
        facade.add_cylinder(col_x, col_y, z0 + 0.75, z_entab - 0.72, col_r, col_r * 0.88, segs=10, mat=0)
        facade.add_cylinder(col_x, col_y, z_entab - 0.72, z_entab, col_r * 0.92, col_r * 1.32, segs=8, mat=3)

        # Projecting Classical Entablature & Cornice Ring (z_entab -> z1)
        facade.add_prism_strip(
            ept(a0, rx_i - 0.6, ry_i - 0.6), ept(a1, rx_i - 0.6, ry_i - 0.6),
            ept(a0, RX_OUT + 1.15, RY_OUT + 1.15), ept(a1, RX_OUT + 1.15, RY_OUT + 1.15),
            z_entab, z1 - 0.55, mat=0, mat_top=0, mat_inner=2
        )
        facade.add_prism_strip(
            ept(a0, rx_i - 0.8, ry_i - 0.8), ept(a1, rx_i - 0.8, ry_i - 0.8),
            ept(a0, RX_OUT + 1.65, RY_OUT + 1.65), ept(a1, RX_OUT + 1.65, RY_OUT + 1.65),
            z1 - 0.55, z1, mat=3, mat_top=0, mat_inner=2
        )

        # Inner vaulted ambulatory walkway deck between outer facade and cavea shell
        if s_idx > 0:
            facade.add_prism_strip(
                ept(a0, rx_i - 7.5, ry_i - 7.5), ept(a1, rx_i - 7.5, ry_i - 7.5),
                p0_i, p1_i,
                z0 - 0.45, z0 + 0.25, mat=4, mat_top=1, mat_inner=4
            )

# ---- Story 4: Corinthian Attic Wall (32.0m -> 43.2m) + 48 Velarium Awning Masts & Crimson Sails! ----
z_att0, z_att1 = 32.0, 42.8
att_thick = 2.4
for i in range(BAYS):
    a0 = (i / BAYS) * tau
    a1 = ((i + 1) / BAYS) * tau
    am = 0.5 * (a0 + a1)
    p0_o, p1_o = ept(a0, RX_OUT, RY_OUT), ept(a1, RX_OUT, RY_OUT)
    p0_i, p1_i = ept(a0, RX_OUT - att_thick, RY_OUT - att_thick), ept(a1, RX_OUT - att_thick, RY_OUT - att_thick)

    if i % 2 == 0:
        # Bay with recessed rectangular attic window opening!
        pl_o, pr_o = lerp2(p0_o, p1_o, 0.30), lerp2(p0_o, p1_o, 0.70)
        pl_i, pr_i = lerp2(p0_i, p1_i, 0.30), lerp2(p0_i, p1_i, 0.70)
        facade.add_prism_strip(p0_i, pl_i, p0_o, pl_o, z_att0, z_att1 - 1.4, mat=1, mat_inner=4)
        facade.add_prism_strip(pr_i, p1_i, pr_o, p1_o, z_att0, z_att1 - 1.4, mat=1, mat_inner=4)
        facade.add_prism_strip(pl_i, pr_i, pl_o, pr_o, z_att0, z_att0 + 3.0, mat=0, mat_inner=4)
        facade.add_prism_strip(pl_i, pr_i, pl_o, pr_o, z_att0 + 6.4, z_att1 - 1.4, mat=0, mat_inner=4)
    else:
        # Solid travertine panel bay adorned with bronze shield medallion!
        facade.add_prism_strip(p0_i, p1_i, p0_o, p1_o, z_att0, z_att1 - 1.4, mat=0, mat_inner=4)
        nx, ny = enorm(am, RX_OUT, RY_OUT)
        pm = ept(am, RX_OUT, RY_OUT)
        facade.add_box_local((pm[0] + nx * 0.25, pm[1] + ny * 0.25, z_att0 + 5.0), (0.35, 2.6, 2.6), atan2(ny, nx), mat=7)

    # Flat Corinthian Pilaster at a0
    nx, ny = enorm(a0, RX_OUT, RY_OUT)
    facade.add_box_local((p0_o[0] + nx * 0.28, p0_o[1] + ny * 0.28, 0.5 * (z_att0 + z_att1 - 1.4)), (0.58, 0.95, z_att1 - 1.4 - z_att0), atan2(ny, nx), mat=3)

    # Grand Attic Crown Cornice (41.4m -> 43.4m)
    facade.add_prism_strip(
        ept(a0, RX_OUT - att_thick - 0.6, RY_OUT - att_thick - 0.6),
        ept(a1, RX_OUT - att_thick - 0.6, RY_OUT - att_thick - 0.6),
        ept(a0, RX_OUT + 1.85, RY_OUT + 1.85),
        ept(a1, RX_OUT + 1.85, RY_OUT + 1.85),
        z_att1 - 1.4, z_att1 + 0.6, mat=3, mat_top=0, mat_inner=2
    )

    # Iconic Velarium Wooden Awning Mast rising to 49m + Gilded Finial!
    mx, my = ept(a0, RX_OUT - 0.6, RY_OUT - 0.6)
    facade.add_cylinder(mx, my, z_att1 - 1.0, z_att1 + 6.4, 0.26, 0.18, segs=6, mat=10)
    facade.add_cylinder(mx, my, z_att1 + 6.4, z_att1 + 7.2, 0.34, 0.04, segs=6, mat=7)

facade.build_object()

# =============================================================================
# 2. IMPERIAL CRIMSON & GOLD VELARIUM AWNING CANOPY SAILS (48 Swept Sails!)
# =============================================================================
velarium = MeshCollector('ColosseumVelarium')
for i in range(BAYS):
    a0 = (i / BAYS) * tau
    a1 = ((i + 1) / BAYS) * tau
    # Leave crisp gap between sails so sunlight shafts pour dramatically into the arena!
    aa = a0 + (a1 - a0) * 0.08
    ab = a1 - (a1 - a0) * 0.08
    p0_o = ept(aa, RX_OUT - 1.5, RY_OUT - 1.5)
    p1_o = ept(ab, RX_OUT - 1.5, RY_OUT - 1.5)
    p0_m = ept(aa, RX_OUT - 13.5, RY_OUT - 11.5)
    p1_m = ept(ab, RX_OUT - 13.5, RY_OUT - 11.5)
    p0_i = ept(aa, RX_OUT - 24.5, RY_OUT - 20.5)
    p1_i = ept(ab, RX_OUT - 24.5, RY_OUT - 20.5)
    # Catenerary sagging crimson-and-gold canopy sail
    sail_mat = 6 if i % 4 != 0 else 7
    velarium.add_quad((p0_o[0], p0_o[1], 45.2), (p1_o[0], p1_o[1], 45.2), (p1_m[0], p1_m[1], 41.2), (p0_m[0], p0_m[1], 41.2), sail_mat)
    velarium.add_quad((p0_m[0], p0_m[1], 41.2), (p1_m[0], p1_m[1], 41.2), (p1_i[0], p1_i[1], 39.2), (p0_i[0], p0_i[1], 39.2), 6)
velarium.build_object()

# =============================================================================
# 3. INTERIOR 4-TIER SLOPED SPECTATOR CAVEA BOWL, PODIUM WALL & EMPEROR'S BOX
# =============================================================================
cavea = MeshCollector('ColosseumCavea')

# 3.8m Marble Podium Wall ringing the 112m x 84m Sand Battle Arena (open at 4 Axial Gates!)
for i in range(BAYS):
    a0 = (i / BAYS) * tau
    a1 = ((i + 1) / BAYS) * tau
    p0_in, p1_in = ept(a0, RX_IN, RY_IN), ept(a1, RX_IN, RY_IN)
    p0_pw, p1_pw = ept(a0, RX_IN + 2.4, RY_IN + 2.4), ept(a1, RX_IN + 2.4, RY_IN + 2.4)
    if i in AXIAL_GATES:
        # Tall Vaulted Axial Entry Tunnel from outer wall straight into the arena sand!
        # Tunnel ceiling lintel at z = 7.6m so the player & Titan Boss walk/fly right underneath!
        g0_o, g1_o = ept(a0, RX_OUT - 3.2, RY_OUT - 3.2), ept(a1, RX_OUT - 3.2, RY_OUT - 3.2)
        cavea.add_prism_strip(p0_in, p1_in, g0_o, g1_o, 7.6, 9.2, mat=1, mat_top=0, mat_inner=2)
        # Side retaining walls flanking the grand axial entrance passage
        cavea.add_prism_strip(p0_in, lerp2(p0_in, p1_in, 0.08), g0_o, lerp2(g0_o, g1_o, 0.08), 0.0, 9.2, mat=3)
        cavea.add_prism_strip(lerp2(p0_in, p1_in, 0.92), p1_in, lerp2(g0_o, g1_o, 0.92), g1_o, 0.0, 9.2, mat=3)
        # Raised iron portcullis gate teeth hanging at top of archway (z = 5.4..7.6m)
        for pk in range(5):
            u = 0.18 + pk * 0.16
            gp = lerp2(p0_in, p1_in, u)
            cavea.add_cylinder(gp[0], gp[1], 5.3, 7.6, 0.12, 0.12, segs=6, mat=9)
        continue

    # Marble Podium Wall + Golden Coping Rail
    cavea.add_prism_strip(p0_in, p1_in, p0_pw, p1_pw, 0.0, 3.6, mat=3, mat_top=3, mat_inner=3)
    cavea.add_prism_strip(
        ept(a0, RX_IN - 0.3, RY_IN - 0.3), ept(a1, RX_IN - 0.3, RY_IN - 0.3),
        p0_pw, p1_pw,
        3.6, 4.15, mat=7, mat_top=3, mat_inner=7
    )

# Sloped Concentric Spectator Seating Bowl (16 stepped stone rows rising from y=4.15m to y=33.2m!)
# Divided into 3 major Praecinctiones (walkway aisles) + Upper Colonnade Portico!
SEAT_STEPS = 18
for step in range(SEAT_STEPS):
    t0 = step / SEAT_STEPS
    t1 = (step + 1) / SEAT_STEPS
    # Radial interpolation from Podium Edge (RX_IN+2.4) to Inner Attic Wall (RX_OUT-3.2)
    rx0 = (RX_IN + 2.4) + (RX_OUT - 3.6 - (RX_IN + 2.4)) * t0
    ry0 = (RY_IN + 2.4) + (RY_OUT - 3.6 - (RY_IN + 2.4)) * t0
    rx1 = (RX_IN + 2.4) + (RX_OUT - 3.6 - (RX_IN + 2.4)) * t1
    ry1 = (RY_IN + 2.4) + (RY_OUT - 3.6 - (RY_IN + 2.4)) * t1
    z_low = 4.15 + 28.8 * (t0 ** 1.06)
    z_hi  = 4.15 + 28.8 * (t1 ** 1.06)
    is_aisle = step in (5, 11, 17)
    seat_mat = 3 if step < 6 else (0 if step < 12 else 1)
    if is_aisle:
        seat_mat = 2

    for i in range(BAYS):
        # Leave lower 4 steps clear above the 4 axial triumphal gate tunnels!
        if i in AXIAL_GATES and step < 4:
            continue
        a0 = (i / BAYS) * tau
        a1 = ((i + 1) / BAYS) * tau
        # Radial stairways every 3rd bay (16 radial staircases!)
        is_stair = (i % 3 == 1) and not is_aisle
        cavea.add_prism_strip(
            ept(a0, rx0, ry0), ept(a1, rx0, ry0),
            ept(a0, rx1, ry1), ept(a1, rx1, ry1),
            z_low - 1.8, z_hi,
            mat=4, mat_top=3 if is_stair else seat_mat, mat_inner=seat_mat
        )
        # Dark vaulted Vomitoria entrance portals along the 2 main walkways!
        if step in (6, 12) and i % 3 == 0 and i not in AXIAL_GATES:
            vm0 = lerp2(ept(a0, rx0, ry0), ept(a1, rx0, ry0), 0.32)
            vm1 = lerp2(ept(a0, rx0, ry0), ept(a1, rx0, ry0), 0.68)
            vm0_b = lerp2(ept(a0, rx1, ry1), ept(a1, rx1, ry1), 0.32)
            vm1_b = lerp2(ept(a0, rx1, ry1), ept(a1, rx1, ry1), 0.68)
            cavea.add_prism_strip(vm0, vm1, vm0_b, vm1_b, z_low + 0.1, z_hi + 2.4, mat=9, mat_top=0, mat_inner=9)

# Upper Summa Cavea Colonnade Columns ringing the top gallery (z = 33.0m -> 41.2m)!
for i in range(BAYS):
    a0 = (i / BAYS) * tau
    cx, cy = ept(a0, RX_OUT - 6.2, RY_OUT - 6.0)
    cavea.add_cylinder(cx, cy, 32.8, 40.6, 0.42, 0.36, segs=8, mat=3)
    cavea.add_cylinder(cx, cy, 40.6, 41.3, 0.38, 0.56, segs=8, mat=7)

# ---- Imperial Emperor's Box (Pulvinar) overlooking North Axis (y = +RY_IN, angle = pi/2) ----
# Stands proudly above the North Podium (z = 9.2m -> 18.5m) with 6 Marble Columns & Crimson Canopy!
emp_y = RY_IN + 6.5
cavea.add_box_local((0.0, emp_y, 9.8), (15.5, 9.2, 1.4), 0.0, mat=3)
cavea.add_box_local((0.0, emp_y - 4.3, 11.2), (15.5, 0.6, 1.5), 0.0, mat=7)  # Golden front rail
for kx in (-6.6, -4.0, -1.4, 1.4, 4.0, 6.6):
    cavea.add_cylinder(kx, emp_y - 3.8, 10.5, 16.8, 0.44, 0.38, segs=10, mat=3)
    cavea.add_cylinder(kx, emp_y + 3.6, 10.5, 16.8, 0.44, 0.38, segs=10, mat=3)
cavea.add_box_local((0.0, emp_y, 17.3), (16.4, 9.8, 1.1), 0.0, mat=3)
cavea.add_box_local((0.0, emp_y, 18.4), (15.2, 8.8, 1.2), 0.0, mat=6)  # Imperial Crimson Baldachin Roof
# Crimson Imperial Tapestry Banners draped down from Emperor's Box
for bx in (-5.0, 0.0, 5.0):
    cavea.add_box_local((bx, emp_y - 4.65, 8.2), (2.4, 0.16, 4.4), 0.0, mat=6)
    cavea.add_box_local((bx, emp_y - 4.72, 6.1), (2.5, 0.18, 0.45), 0.0, mat=7)

cavea.build_object()

# =============================================================================
# 4. ARENA SAND FLOOR (112m x 84m), HYPOGEUM GRATE, BRAZIERS & EXTERIOR PLAZA
# =============================================================================
arena = MeshCollector('ColosseumArenaFloor')

# Smooth Elliptical Golden Sand Battle Floor (Rx = 56.5m, Ry = 42.5m) at z = 0.0m!
RINGS = 6
for r_idx in range(RINGS):
    f0 = r_idx / RINGS
    f1 = (r_idx + 1) / RINGS
    for i in range(BAYS):
        a0 = (i / BAYS) * tau
        a1 = ((i + 1) / BAYS) * tau
        p00 = ept(a0, (RX_IN + 1.0) * f0, (RY_IN + 1.0) * f0)
        p10 = ept(a1, (RX_IN + 1.0) * f0, (RY_IN + 1.0) * f0)
        p11 = ept(a1, (RX_IN + 1.0) * f1, (RY_IN + 1.0) * f1)
        p01 = ept(a0, (RX_IN + 1.0) * f1, (RY_IN + 1.0) * f1)
        floor_mat = 5
        if r_idx == 0:
            floor_mat = 7 if i % 4 == 0 else 8  # Central gilded bronze Hypogeum medallion!
        arena.add_quad((p00[0], p00[1], 0.0), (p10[0], p10[1], 0.0), (p11[0], p11[1], 0.0), (p01[0], p01[1], 0.0), floor_mat)

# Central Sunken Hypogeum Bronze Grate Crossbars & Ceremonial Rim (r = 9.5m)
for g in range(-3, 4):
    arena.add_box_local((g * 2.2, 0.0, 0.04), (0.32, 13.0, 0.08), 0.0, mat=8)
    arena.add_box_local((0.0, g * 2.2, 0.04), (13.0, 0.32, 0.08), 0.0, mat=8)

# 16 Monumental Bronze Tripod Fire-Braziers ringing the inner Podium Wall!
for k in range(16):
    a = (k / 16) * tau + pi / 16
    bx, by = ept(a, RX_IN - 2.6, RY_IN - 2.6)
    arena.add_cylinder(bx, by, 0.0, 0.55, 1.35, 1.15, segs=8, mat=3)   # marble pedestal
    arena.add_cylinder(bx, by, 0.55, 2.35, 0.72, 1.05, segs=8, mat=8)  # bronze tripod bowl
    arena.add_cylinder(bx, by, 2.35, 2.68, 0.92, 0.45, segs=8, mat=11) # blazing glowing ember mound!

# Exterior Grand Roman Travertine Plaza Apron surrounding the Colosseum (Rx = 120m, Ry = 104m)
for i in range(BAYS):
    a0 = (i / BAYS) * tau
    a1 = ((i + 1) / BAYS) * tau
    p0_i, p1_i = ept(a0, RX_OUT + 1.2, RY_OUT + 1.2), ept(a1, RX_OUT + 1.2, RY_OUT + 1.2)
    p0_o, p1_o = ept(a0, RX_OUT + 28.0, RY_OUT + 28.0), ept(a1, RX_OUT + 28.0, RY_OUT + 28.0)
    arena.add_quad((p0_i[0], p0_i[1], -0.15), (p1_i[0], p1_i[1], -0.15), (p1_o[0], p1_o[1], -0.25), (p0_o[0], p0_o[1], -0.25), 0 if i % 2 == 0 else 1)

# Grand Imperial Stone Avenue paving stretching North (+Y in Blender = +Z in Three.js toward the town!)
arena.add_box_local((0.0, RY_OUT + 55.0, -0.18), (22.0, 95.0, 0.28), 0.0, mat=0)
# Twin flanking colonnade obelisks framing the Imperial Avenue approach!
for side in (-1, 1):
    for row in range(4):
        oy = RY_OUT + 22.0 + row * 22.0
        ox = side * 13.5
        arena.add_box_local((ox, oy, 0.7), (2.4, 2.4, 1.4), 0.0, mat=3)
        arena.add_cylinder(ox, oy, 1.4, 9.2, 0.78, 0.56, segs=10, mat=0)
        arena.add_cylinder(ox, oy, 9.2, 10.6, 0.62, 0.06, segs=4, mat=7)

arena.build_object()

# ---- Export clean GLB directly into public/colosseum/roman_colosseum.glb ----
bpy.ops.export_scene.gltf(
    filepath=str(out_glb),
    export_format='GLB',
    export_apply=True,
    export_yup=True,
    export_materials='EXPORT',
    export_normals=True,
    export_texcoords=False,
)
print(f"EXPORTED ROMAN COLOSSEUM GLB: {out_glb} ({out_glb.stat().st_size} bytes)")
