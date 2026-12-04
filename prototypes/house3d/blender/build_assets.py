"""
TRACE house — furniture asset builder (Blender 5.x, run headless).

    blender --background --factory-startup --python blender/build_assets.py -- --out public/models [--only sofa,bed] [--preview previews/]

Each asset is modelled procedurally (bevel -> subsurf, soft cushions, cloth-simulated duvet, pleated
curtains, leafy plants), exported as its own GLB (Y-up, modifiers applied) and optionally rendered to a
preview PNG for visual QA.

Conventions
- 1 unit = 1 m. Assets sit on z=0 (floor) and face -Y (= +z in three.js after the glTF Y-up conversion).
- Material names are "<kind>_<label>" (fabric, wood, plain, leaf, metal, emit, glass). The web app keys its
  illustration (toon) materials on <kind> and uses the exported base colour.
"""
import bpy, bmesh, math, os, sys, random
from mathutils import Vector

# ----------------------------------------------------------------- args
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
def arg(name, default=None):
    return argv[argv.index(name) + 1] if name in argv else default
OUT = os.path.abspath(arg("--out", "public/models"))
ONLY = set(arg("--only", "").split(",")) - {""}
PREVIEW = arg("--preview")
os.makedirs(OUT, exist_ok=True)
if PREVIEW:
    os.makedirs(PREVIEW, exist_ok=True)

# ----------------------------------------------------------------- helpers
def lin(h):
    h = h.lstrip("#")
    out = []
    for i in (0, 2, 4):
        c = int(h[i:i + 2], 16) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return (*out, 1.0)

_mats = {}
def mat(name, hexcol, rough=0.8, emit=False, alpha=1.0):
    if name in _mats:
        return _mats[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = lin(hexcol)
    b.inputs["Roughness"].default_value = rough
    if emit:
        b.inputs["Emission Color"].default_value = lin(hexcol)
        b.inputs["Emission Strength"].default_value = 2.0
    if alpha < 1:
        b.inputs["Alpha"].default_value = alpha
    m.diffuse_color = lin(hexcol)  # viewport/workbench colour for previews
    _mats[name] = m
    return m

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _mats.clear()

def active():
    return bpy.context.view_layer.objects.active

def finish(obj, m, smooth=True):
    if isinstance(m, list):
        for x in m:
            obj.data.materials.append(x)
    else:
        obj.data.materials.append(m)
    for p in obj.data.polygons:
        p.use_smooth = smooth
    return obj

def apply_mods(obj):
    with bpy.context.temp_override(object=obj, active_object=obj, selected_objects=[obj], selected_editable_objects=[obj]):
        for md in list(obj.modifiers):
            bpy.ops.object.modifier_apply(modifier=md.name)

def apply_scale(obj):
    with bpy.context.temp_override(object=obj, active_object=obj, selected_objects=[obj], selected_editable_objects=[obj]):
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)

def bevel(obj, w, seg=3, angle=None):
    b = obj.modifiers.new("Bevel", "BEVEL")
    b.width, b.segments = w, seg
    if angle:
        b.limit_method, b.angle_limit = "ANGLE", angle
    return b

def subsurf(obj, lv=2):
    s = obj.modifiers.new("Subsurf", "SUBSURF")
    s.levels = s.render_levels = lv
    return s

def box(name, dims, loc, m, bev=0.0, seg=3, sub=0, smooth=None, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = active(); o.name = name
    o.scale = dims
    apply_scale(o)
    if bev:
        bevel(o, bev, seg)  # bevel BEFORE subsurf (avoids pinching)
    if sub:
        subsurf(o, sub)
    return finish(o, m, smooth if smooth is not None else bool(bev or sub))

def soft_block(name, dims, loc, m, bev=0.05, bulge=0.03, rot=(0, 0, 0), sub=2):
    """Upholstered cushion: rounded box whose top swells gently in the middle."""
    o = box(name, dims, (0, 0, 0), m, bev=bev, seg=4, sub=sub)
    apply_mods(o)
    hx, hy, hz = dims[0] / 2, dims[1] / 2, dims[2] / 2
    for v in o.data.vertices:
        fx = max(0.0, 1 - (v.co.x / hx) ** 2)
        fy = max(0.0, 1 - (v.co.y / hy) ** 2)
        if v.co.z > 0:
            v.co.z += bulge * fx * fy
        else:
            v.co.z -= bulge * 0.3 * fx * fy
    o.location, o.rotation_euler = loc, rot
    return o

def cyl(name, r, depth, loc, m, verts=24, r2=None, rot=(0, 0, 0), bev=0.0, fill="NGON", smooth=True):
    if r2 is None:
        bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=depth, location=loc, rotation=rot, end_fill_type=fill)
    else:
        bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r, radius2=r2, depth=depth, location=loc, rotation=rot, end_fill_type=fill)
    o = active(); o.name = name
    if bev:
        bevel(o, bev, 2, angle=math.radians(40))
    return finish(o, m, smooth)

def sphere(name, r, loc, m, scale=(1, 1, 1), seg=24, rings=16):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=rings, radius=r, location=loc)
    o = active(); o.name = name; o.scale = scale
    apply_scale(o)
    return finish(o, m, True)

def rod(name, p1, p2, r, m, verts=10):
    p1, p2 = Vector(p1), Vector(p2)
    d = p2 - p1
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=d.length, location=(p1 + p2) / 2)
    o = active(); o.name = name
    o.rotation_mode = "QUATERNION"
    o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d.normalized())
    return finish(o, m, True)

def grid(name, xs, ys):
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=xs, y_subdivisions=ys, size=1)
    o = active(); o.name = name
    return o

def join_all(name):
    """Apply every modifier, then merge all meshes into one object: one draw call per material in three.js."""
    meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    for o in meshes:
        if o.modifiers:
            apply_mods(o)
        # bake object transforms so the merge keeps placement
        with bpy.context.temp_override(object=o, active_object=o, selected_objects=[o], selected_editable_objects=[o]):
            bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    if len(meshes) > 1:
        with bpy.context.temp_override(active_object=meshes[0], object=meshes[0], selected_objects=meshes, selected_editable_objects=meshes):
            bpy.ops.object.join()
    meshes[0].name = name

def export(name):
    join_all(name)
    path = os.path.join(OUT, name + ".glb")
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", export_apply=True, export_yup=True,
                              use_selection=False, export_materials="EXPORT", export_cameras=False, export_lights=False)
    print(f"[asset] {name}: {os.path.getsize(path) / 1024:.0f} KB, {sum(len(o.data.polygons) for o in bpy.data.objects if o.type == 'MESH')} faces")
    if PREVIEW:
        preview(name)

def preview(name):
    sc = bpy.context.scene
    objs = [o for o in bpy.data.objects if o.type == "MESH"]
    lo = Vector((min(min((o.matrix_world @ Vector(c))[i] for c in o.bound_box) for o in objs) for i in range(3)))
    hi = Vector((max(max((o.matrix_world @ Vector(c))[i] for c in o.bound_box) for o in objs) for i in range(3)))
    ctr, size = (lo + hi) / 2, (hi - lo).length
    cam_data = bpy.data.cameras.new("cam"); cam_data.lens = 50
    cam = bpy.data.objects.new("cam", cam_data); sc.collection.objects.link(cam)
    cam.location = ctr + Vector((1.0, -1.35, 0.75)).normalized() * size * 1.55
    cam.rotation_mode = "QUATERNION"
    cam.rotation_quaternion = (ctr - cam.location).to_track_quat("-Z", "Y")
    sc.camera = cam
    sc.render.engine = "BLENDER_WORKBENCH"
    sh = sc.display.shading
    sh.light, sh.color_type, sh.show_cavity, sh.show_shadows = "STUDIO", "MATERIAL", True, True
    sc.render.resolution_x = sc.render.resolution_y = 420
    sc.render.film_transparent = False
    sc.world = sc.world or bpy.data.worlds.new("w")
    sc.render.filepath = os.path.join(PREVIEW, name + ".png")
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(cam)

# ----------------------------------------------------------------- palette (from the reference illustration)
P = dict(sofa="#7a9dc6", sofa2="#86a8cf", wood="#e6c497", woodDark="#c99f70", white="#fbf8f3", cream="#f6eee2",
         blue="#8fb4da", blueSoft="#b9d2ea", navy="#33547e", leaf="#5e9a62", leaf2="#7fb46f", leaf3="#4f8657",
         curtain="#bcd6ec", ribbon="#eabf57", chair="#f6f7f9", grey="#c9d0d8", bulb="#ffe7b8", pot="#f4efe6", soil="#6b5444")

# ----------------------------------------------------------------- assets
def a_sofa():
    W, D = 2.85, 0.95
    fab, fab2, wood = mat("fabric_sofa", P["sofa"]), mat("fabric_sofaCushion", P["sofa2"]), mat("wood_leg", P["woodDark"], 0.6)
    box("base", (W, D, 0.28), (0, 0, 0.25), fab, bev=0.11, seg=5, sub=2)
    for s in (-1, 1):
        box(f"arm{s}", (0.3, D, 0.64), (s * (W / 2 - 0.15), 0, 0.43), fab, bev=0.14, seg=6, sub=2)
    box("back", (W - 0.5, 0.3, 0.58), (0, D / 2 - 0.15, 0.66), fab, bev=0.13, seg=5, sub=2)
    for i, x in enumerate((-0.8, 0, 0.8)):
        soft_block(f"seat{i}", (0.8, 0.74, 0.2), (x, -0.07, 0.47), fab2, bev=0.085, bulge=0.06)
        soft_block(f"backc{i}", (0.78, 0.5, 0.24), (x, D / 2 - 0.32, 0.85), fab2, bev=0.1, bulge=0.07, rot=(math.radians(78), 0, 0))
    for sx in (-1, 1):
        for sy in (-1, 1):
            cyl(f"leg{sx}{sy}", 0.035, 0.12, (sx * (W / 2 - 0.12), sy * (D / 2 - 0.1), 0.06), wood, r2=0.024, verts=12)

def a_pillow():
    soft_block("pillow", (0.46, 0.17, 0.42), (0, 0, 0.21), mat("fabric_pillow", "#f7f9fc"), bev=0.08, bulge=0.09, rot=(0, 0, 0))
    o = bpy.data.objects["pillow"]
    # pinch the four corners a little: classic pillow silhouette
    for v in o.data.vertices:
        r = math.hypot(v.co.x / 0.23, v.co.z / 0.21)
        v.co.y *= max(0.35, 1.15 - 0.55 * r)

def a_bed():
    W, L = 2.05, 2.75
    wood, navy, white = mat("wood_bed", P["wood"], 0.55), mat("fabric_headboard", P["navy"]), mat("fabric_mattress", "#fbfcfe")
    duvet, fold = mat("fabric_duvet", P["blue"]), mat("fabric_duvetFold", P["blueSoft"])
    box("frame", (W, L, 0.2), (0, 0, 0.22), wood, bev=0.03, seg=3)
    for sx in (-1, 1):
        for sy in (-1, 1):
            box(f"leg{sx}{sy}", (0.09, 0.09, 0.14), (sx * (W / 2 - 0.07), sy * (L / 2 - 0.07), 0.07), wood, bev=0.01)
    # arched upholstered headboard (grid -> arch -> solidify -> bevel -> subsurf)
    hb = grid("headboard", 16, 8)
    for v in hb.data.vertices:
        u, t = v.co.x, v.co.y + 0.5
        top = 1.25 + 0.2 * math.cos(math.pi * u)
        v.co = Vector((u * (W + 0.1), 0, 0.15 + t * top))
    so = hb.modifiers.new("Solid", "SOLIDIFY"); so.thickness, so.offset = 0.16, 0
    bevel(hb, 0.075, 4); subsurf(hb, 2)
    hb.location = (0, L / 2 + 0.02, 0)
    finish(hb, navy)
    mat_o = box("mattress", (1.92, 2.58, 0.26), (0, -0.02, 0.44), white, bev=0.1, seg=5, sub=2)
    # duvet: cloth-simulated sheet falling onto the mattress
    ok = False
    try:
        for o in (mat_o, bpy.data.objects["frame"]):
            o.modifiers.new("Collision", "COLLISION")
            o.collision.thickness_outer = 0.012
        d = grid("duvet", 46, 40)
        d.scale = (2.25, 1.95, 1); apply_scale(d)
        d.location = (0, -0.38, 0.86)
        cl = d.modifiers.new("Cloth", "CLOTH")
        cl.settings.quality, cl.settings.mass = 6, 0.4
        cl.settings.tension_stiffness = cl.settings.compression_stiffness = 12
        cl.settings.bending_stiffness = 0.6
        cl.collision_settings.distance_min = 0.012
        cl.point_cache.frame_start, cl.point_cache.frame_end = 1, 60
        sc = bpy.context.scene
        for f in range(1, 61):
            sc.frame_set(f)
        apply_mods(d)
        for o in (mat_o, bpy.data.objects["frame"]):
            o.modifiers.remove(o.modifiers["Collision"])
        so = d.modifiers.new("Solid", "SOLIDIFY"); so.thickness = 0.05
        subsurf(d, 1)
        finish(d, duvet)
        ok = True
    except Exception as e:  # fall back to a soft drape if the simulation is unavailable
        print("[asset] cloth sim failed, using soft drape:", e)
    if not ok:
        soft_block("duvet", (2.02, 1.95, 0.16), (0, -0.38, 0.6), duvet, bev=0.06, bulge=0.04)
    soft_block("fold", (2.0, 0.34, 0.12), (0, 0.66, 0.62), fold, bev=0.05, bulge=0.03)
    for i, x in enumerate((-0.45, 0.45)):
        soft_block(f"pillow{i}", (0.8, 0.44, 0.17), (x, 0.98, 0.72), mat("fabric_bedPillow", "#ffffff"), bev=0.07, bulge=0.06, rot=(math.radians(-14), 0, 0))
    soft_block("cushion", (0.42, 0.14, 0.32), (0.05, 0.78, 0.8), mat("fabric_bedCushion", P["blueSoft"]), bev=0.05, bulge=0.04, rot=(math.radians(-20), 0, math.radians(6)))

def a_curtain():
    """One pleated curtain panel, hanging from z=0 down to -H, gathered by a ribbon tie-back."""
    Wd, H = 0.85, 2.4
    cur, hem, rib = mat("fabric_curtain", P["curtain"]), mat("fabric_curtainHem", P["blue"]), mat("plain_ribbon", P["ribbon"], 0.5)
    g = grid("curtain", 28, 36)
    tie = 0.6
    for v in g.data.vertices:
        u, t = v.co.x, -(v.co.y - 0.5)  # t: 0 top -> 1 bottom
        gather = 1 - 0.58 * math.exp(-((t - tie) / 0.13) ** 2)
        flare = 1 + 0.12 * max(0.0, t - tie)
        w = Wd * gather * flare
        amp = 0.035 + 0.03 * (1 - gather)
        v.co = Vector((u * w, amp * math.sin(u * math.pi * 8), -t * H))
    for p in g.data.polygons:
        p.material_index = 1 if p.center.z < -H * 0.93 else 0
    so = g.modifiers.new("Solid", "SOLIDIFY"); so.thickness = 0.012
    subsurf(g, 1)
    finish(g, [cur, hem])
    bpy.ops.mesh.primitive_torus_add(major_radius=Wd * 0.42 * 0.5, minor_radius=0.025, location=(0, 0, -tie * H))
    t = active(); t.name = "tie"; t.scale = (1, 0.55, 1.0); t.rotation_euler = (math.radians(90), 0, 0); apply_scale(t); finish(t, rib)
    for s in (-1, 1):
        sphere(f"bow{s}", 0.06, (s * 0.1, -0.06, -tie * H + 0.02), rib, scale=(1.3, 0.5, 0.8))
    box("bowTail", (0.035, 0.02, 0.2), (0.05, -0.06, -tie * H - 0.12), rib, rot=(0, 0.3, 0))

def a_office_chair():
    white, grey, blue = mat("fabric_chair", P["chair"]), mat("metal_chairBase", P["grey"], 0.4), mat("fabric_chairHead", P["blueSoft"])
    for i in range(5):
        a = i / 5 * math.tau
        rod(f"legArm{i}", (0, 0, 0.09), (math.cos(a) * 0.32, math.sin(a) * 0.32, 0.07), 0.025, grey)
        sphere(f"caster{i}", 0.04, (math.cos(a) * 0.34, math.sin(a) * 0.34, 0.04), mat("plain_caster", "#5c6676"))
    cyl("lift", 0.035, 0.36, (0, 0, 0.28), grey)
    soft_block("seat", (0.58, 0.56, 0.14), (0, -0.02, 0.52), white, bev=0.06, bulge=0.05)
    back = grid("backrest", 10, 14)
    for v in back.data.vertices:
        u, t = v.co.x, v.co.y + 0.5
        width = 0.5 * (1 - 0.12 * t)
        v.co = Vector((u * width, -0.09 * (u * 2) ** 2 + 0.05 * math.sin(t * math.pi), t * 0.78))
    so = back.modifiers.new("Solid", "SOLIDIFY"); so.thickness = 0.09
    bevel(back, 0.03, 3); subsurf(back, 2)
    back.location, back.rotation_euler = (0, 0.29, 0.6), (math.radians(-10), 0, 0)
    finish(back, white)
    rod("spine", (0, 0.05, 0.5), (0, 0.3, 0.66), 0.025, grey)
    soft_block("head", (0.32, 0.1, 0.13), (0, 0.42, 1.36), blue, bev=0.04, bulge=0.02)
    for s in (-1, 1):
        rod(f"armPost{s}", (s * 0.31, 0.02, 0.52), (s * 0.31, 0.02, 0.72), 0.018, grey)
        box(f"armPad{s}", (0.07, 0.3, 0.04), (s * 0.31, 0.0, 0.74), mat("plain_armPad", "#e9edf2"), bev=0.015)

def a_coffee_table():
    wood, light, dark = mat("wood_table", P["wood"], 0.5), mat("wood_tableShelf", "#efd6b0", 0.55), mat("wood_tableLeg", P["woodDark"], 0.55)
    box("top", (1.55, 0.82, 0.07), (0, 0, 0.42), wood, bev=0.03, seg=3)
    box("shelf", (1.33, 0.64, 0.035), (0, 0, 0.15), light, bev=0.012)
    for sx in (-1, 1):
        for sy in (-1, 1):
            cyl(f"leg{sx}{sy}", 0.035, 0.4, (sx * 0.68, sy * 0.33, 0.2), dark, r2=0.026, verts=12)

def a_lamp_table():
    wood, shade, bulb = mat("wood_lampBase", P["wood"], 0.5), mat("fabric_shade", P["cream"]), mat("emit_bulb", P["bulb"], emit=True)
    sphere("base", 0.1, (0, 0, 0.07), wood, scale=(1, 1, 0.75))
    cyl("stem", 0.016, 0.28, (0, 0, 0.27), mat("metal_stem", "#cbb08a", 0.4))
    cyl("shade", 0.19, 0.24, (0, 0, 0.47), shade, r2=0.11, verts=28, fill="NOTHING")
    s = bpy.data.objects["shade"]; so = s.modifiers.new("Solid", "SOLIDIFY"); so.thickness = 0.008
    sphere("bulb", 0.055, (0, 0, 0.42), bulb)

def a_lamp_floor():
    wood, shade, bulb = mat("wood_floorBase", P["woodDark"], 0.5), mat("fabric_floorShade", P["cream"]), mat("emit_floorBulb", P["bulb"], emit=True)
    cyl("base", 0.19, 0.04, (0, 0, 0.02), wood, r2=0.17, bev=0.01)
    cyl("pole", 0.018, 1.5, (0, 0, 0.78), mat("metal_pole", "#b99c78", 0.4))
    cyl("shade", 0.28, 0.32, (0, 0, 1.6), shade, r2=0.16, verts=32, fill="NOTHING")
    s = bpy.data.objects["shade"]; so = s.modifiers.new("Solid", "SOLIDIFY"); so.thickness = 0.01
    sphere("bulb", 0.07, (0, 0, 1.52), bulb)

# ---- plants
def leaf_obj(name, length, width, m, curl=0.25, heart=False, rib=0.12, sub=None):
    # small leaves are only a few pixels on screen: no subdivision, fewer grid rows
    if sub is None:
        sub = 1 if length >= 0.3 else 0
    o = grid(name, 12 if sub else 7, 4 if sub else 3)
    for v in o.data.vertices:
        t, s = v.co.x + 0.5, v.co.y * 2  # t along, s across (-1..1)
        prof = math.sin(math.pi * min(1.0, t)) ** (0.6 if heart else 0.9)
        if heart:
            prof *= 1.0 + 0.35 * math.exp(-((t - 0.2) / 0.15) ** 2)
        w = width * prof
        v.co = Vector((t * length, s * w / 2, -curl * (t ** 2) * length + rib * w * abs(s)))
    if sub:
        so = o.modifiers.new("Solid", "SOLIDIFY"); so.thickness = 0.006
        subsurf(o, sub)
    return finish(o, m)

def pot(m_pot, r=0.2, h=0.34, band=None):
    cyl("pot", r * 0.8, h, (0, 0, h / 2), m_pot, r2=r, verts=28, bev=0.012)
    cyl("soil", r * 0.92, 0.02, (0, 0, h - 0.02), mat("plain_soil", P["soil"]), verts=24)
    if band:
        cyl("band", r * 0.93, h * 0.16, (0, 0, h * 0.72), mat("plain_potBand", band), r2=r * 0.97, verts=28)
    return h

def place_leaf(o, base, yaw, pitch, roll=0.0):
    o.location = base
    o.rotation_euler = (roll, -pitch, yaw)

def a_plant_leafy(seed=3):
    random.seed(seed)
    h = pot(mat("plain_pot", P["pot"]), band=P["blueSoft"])
    greens = [mat("leaf_a", P["leaf"]), mat("leaf_b", P["leaf2"]), mat("leaf_c", P["leaf3"])]
    for i in range(11):
        yaw = i / 11 * math.tau + random.uniform(-0.2, 0.2)
        pitch = random.uniform(0.55, 1.15)
        ln = random.uniform(0.32, 0.48)
        stem_top = Vector((math.cos(yaw) * 0.05, math.sin(yaw) * 0.05, h + random.uniform(0.08, 0.3)))
        rod(f"stem{i}", (0, 0, h - 0.02), stem_top, 0.008, greens[2])
        lf = leaf_obj(f"leaf{i}", ln, ln * 0.42, greens[i % 3], curl=0.3)
        place_leaf(lf, stem_top, yaw, pitch)

def a_plant_monstera(seed=5):
    random.seed(seed)
    h = pot(mat("plain_pot", "#e9d6bd"), r=0.24, h=0.38)
    greens = [mat("leaf_a", P["leaf"]), mat("leaf_b", P["leaf2"]), mat("leaf_c", P["leaf3"])]
    for i in range(8):
        yaw = i / 8 * math.tau + random.uniform(-0.25, 0.25)
        top = Vector((math.cos(yaw) * random.uniform(0.15, 0.3), math.sin(yaw) * random.uniform(0.15, 0.3), h + random.uniform(0.35, 0.75)))
        rod(f"stem{i}", (0, 0, h - 0.02), top, 0.012, greens[2])
        lf = leaf_obj(f"leaf{i}", random.uniform(0.38, 0.5), random.uniform(0.34, 0.44), greens[i % 2], curl=0.35, heart=True, rib=0.08)
        place_leaf(lf, top, yaw, random.uniform(0.15, 0.55))

def a_plant_tree(seed=7):
    random.seed(seed)
    h = pot(mat("plain_pot", P["pot"]), r=0.26, h=0.42, band=P["blueSoft"])
    trunk = mat("wood_trunk", "#8a6a4a")
    rod("trunk", (0, 0, h - 0.02), (0.03, 0, h + 0.95), 0.03, trunk)
    greens = [mat("leaf_a", P["leaf"]), mat("leaf_b", P["leaf2"])]
    clusters = [(0, 0, 1.45), (0.2, 0.1, 1.22), (-0.2, -0.05, 1.28), (0.06, -0.22, 1.12), (-0.04, 0.05, 1.68)]
    for ci, (cx, cy, cz) in enumerate(clusters):
        c = Vector((cx, cy, h + cz - 0.42))
        rod(f"branch{ci}", (0.02, 0, h + 0.6), c, 0.014, trunk)
        for j in range(22):
            yaw, pitch = random.uniform(0, math.tau), random.uniform(-0.5, 1.0)
            lf = leaf_obj(f"l{ci}_{j}", random.uniform(0.17, 0.25), 0.11, greens[(ci + j) % 2], curl=0.18)
            place_leaf(lf, c + Vector((random.uniform(-0.06, 0.06), random.uniform(-0.06, 0.06), random.uniform(-0.05, 0.05))), yaw, pitch)

def a_plant_bush(seed=11):
    """Small round bushy plant for shelves, wall tops and parapets."""
    random.seed(seed)
    h = pot(mat("plain_pot", P["pot"]), r=0.14, h=0.22)
    greens = [mat("leaf_a", P["leaf"]), mat("leaf_b", P["leaf2"]), mat("leaf_c", P["leaf3"])]
    for j in range(34):
        yaw = random.uniform(0, math.tau)
        el = random.uniform(0.15, 1.3)
        base = Vector((math.cos(yaw) * 0.04, math.sin(yaw) * 0.04, h + 0.02 + random.uniform(0, 0.1)))
        lf = leaf_obj(f"b{j}", random.uniform(0.14, 0.2), 0.09, greens[j % 3], curl=0.2)
        place_leaf(lf, base, yaw, el)

def flower(prefix, loc, petal_m, center_m, size=1.0, tilt=0.0):
    """Five-petal flower facing up (tilted outward when tilt>0)."""
    parts = []
    for k in range(5):
        a = k / 5 * math.tau
        o = sphere(f"{prefix}p{k}", 1.0, (0, 0, 0), petal_m, scale=(0.034 * size, 0.019 * size, 0.008 * size), seg=10, rings=6)
        o.location = (math.cos(a) * 0.03 * size, math.sin(a) * 0.03 * size, 0)
        o.rotation_euler = (0, 0, a)
        parts.append(o)
    parts.append(sphere(f"{prefix}c", 0.014 * size, (0, 0, 0.006 * size), center_m, seg=8, rings=6))
    for o in parts:
        base = Vector(o.location)
        o.location = Vector(loc) + Vector((base.x, base.y * math.cos(tilt), base.y * math.sin(tilt) + base.z))
        o.rotation_euler = (tilt, 0, o.rotation_euler.z)
    return parts

def mound(prefix, cx, cy, cz, rx, ry, n_leaf, n_flower, greens, petals, center_m, spill_front=0.0, seed=1):
    """A soft dome of leaves dotted with flowers; spill_front lets blooms hang over the -Y edge."""
    random.seed(seed)
    for j in range(n_leaf):
        u, v = random.uniform(-1, 1), random.uniform(-1, 1)
        if u * u + v * v > 1:
            continue
        h = (1 - (u * u + v * v)) * 0.16
        lf = leaf_obj(f"{prefix}l{j}", random.uniform(0.12, 0.2), 0.08, greens[j % len(greens)], curl=0.25)
        place_leaf(lf, (cx + u * rx, cy + v * ry, cz + h), random.uniform(0, math.tau), random.uniform(0.0, 0.9))
    for j in range(n_flower):
        u, v = random.uniform(-1, 1), random.uniform(-1, 1)
        if u * u + v * v > 1:
            continue
        h = (1 - (u * u + v * v)) * 0.18 + 0.03
        flower(f"{prefix}f{j}", (cx + u * rx, cy + v * ry, cz + h), petals[j % len(petals)], center_m, size=random.uniform(0.9, 1.35), tilt=random.uniform(-0.3, 0.3))
    # trailing stems with blooms over the front edge
    for j in range(int(spill_front)):
        x = cx + random.uniform(-rx, rx)
        for k in range(4):
            lf = leaf_obj(f"{prefix}s{j}_{k}", 0.1, 0.06, greens[(j + k) % len(greens)], curl=0.1)
            place_leaf(lf, (x + random.uniform(-0.03, 0.03), cy - ry - 0.03, cz - 0.05 - k * 0.09), -math.pi / 2 + random.uniform(-0.4, 0.4), -1.1)
        flower(f"{prefix}sf{j}", (x, cy - ry - 0.05, cz - 0.12 - random.uniform(0, 0.2)), petals[j % len(petals)], center_m, size=1.1, tilt=1.2)

def a_planter_flowers():
    """Long wooden deck planter overflowing with blue and white flowers (reference balcony)."""
    W, D, H = 0.95, 1.6, 0.6
    wood, dark = mat("wood_planter", P["wood"], 0.6), mat("wood_planterSlat", P["woodDark"], 0.6)
    box("planter", (W, D, H), (0, 0, H / 2), wood, bev=0.02, seg=2)
    for i in range(1, 4):
        box(f"slat{i}", (W + 0.004, D + 0.004, 0.012), (0, 0, H * i / 4), dark)
    box("soil", (W - 0.08, D - 0.08, 0.02), (0, 0, H - 0.01), mat("plain_soil", P["soil"]))
    greens = [mat("leaf_a", P["leaf"]), mat("leaf_b", P["leaf2"]), mat("leaf_c", P["leaf3"])]
    petals = [mat("plain_petalBlue", "#7fb3e6"), mat("plain_petalWhite", "#f6f9ff"), mat("plain_petalSky", "#b6d6f2")]
    centre = mat("plain_flowerCentre", "#f2cf6a")
    # rotate the spill to the long side facing the camera (-X side of the box after placement is handled in three.js)
    mound("m", 0, 0, H, W * 0.55, D * 0.52, 70, 46, greens, petals, centre, spill_front=0, seed=4)
    for j in range(7):  # trailing blooms over the long outer side (+X)
        random.seed(40 + j)
        z0 = -D / 2 + (j + 0.5) * D / 7
        for k in range(4):
            lf = leaf_obj(f"t{j}_{k}", 0.1, 0.06, greens[(j + k) % 3], curl=0.1)
            place_leaf(lf, (W / 2 + 0.03, z0 + random.uniform(-0.05, 0.05), H - 0.04 - k * 0.1), random.uniform(-0.4, 0.4), -1.1)
        flower(f"tf{j}", (W / 2 + 0.06, z0, H - 0.15 - random.uniform(0, 0.2)), petals[j % 3], centre, size=1.15, tilt=1.2)

def a_flower_clump():
    """Low mound of leaves and flowers for the lawn edge and corners."""
    greens = [mat("leaf_a", P["leaf"]), mat("leaf_b", P["leaf2"]), mat("leaf_c", P["leaf3"])]
    petals = [mat("plain_petalBlue", "#7fb3e6"), mat("plain_petalWhite", "#f6f9ff")]
    mound("c", 0, 0, 0.0, 0.32, 0.26, 40, 16, greens, petals, mat("plain_flowerCentre", "#f2cf6a"), seed=9)

def a_storage_box():
    """Lidded storage box with a hand hole and a round label (recolour per instance)."""
    body = mat("plain_box", P["blueSoft"], 0.7)
    box("body", (0.42, 0.34, 0.28), (0, 0, 0.14), body, bev=0.02, seg=2)
    box("lid", (0.44, 0.36, 0.05), (0, 0, 0.29), mat("plain_boxLid", "#9fbfdf", 0.7), bev=0.015, seg=2)
    box("hole", (0.12, 0.01, 0.035), (0, -0.172, 0.2), mat("plain_boxHole", "#5f7f9f"), bev=0.006)
    cyl("label", 0.045, 0.01, (0.12, -0.172, 0.12), mat("plain_boxLabel", P["ribbon"]), rot=(math.pi / 2, 0, 0), verts=16)

ASSETS = {
    "sofa": a_sofa, "pillow": a_pillow, "bed": a_bed, "curtain": a_curtain, "office_chair": a_office_chair,
    "coffee_table": a_coffee_table, "lamp_table": a_lamp_table, "lamp_floor": a_lamp_floor,
    "plant_leafy": a_plant_leafy, "plant_monstera": a_plant_monstera, "plant_tree": a_plant_tree, "plant_bush": a_plant_bush,
    "planter_flowers": a_planter_flowers, "flower_clump": a_flower_clump, "storage_box": a_storage_box,
}

for name, fn in ASSETS.items():
    if ONLY and name not in ONLY:
        continue
    reset()
    fn()
    export(name)
print("[asset] done")
