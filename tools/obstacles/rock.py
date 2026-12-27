# 바위 장애물 3종 (Blender/bpy). 사용: python rock.py 출력폴더
import bpy, sys, math, random
from mathutils import Vector, noise
out = sys.argv[1]
for v in range(3):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene; rnd = random.Random(40 + v)
    mat = bpy.data.materials.new('r'); mat.use_nodes = True; nt = mat.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value = .78
    tc = nt.nodes.new('ShaderNodeTexCoord'); ns = nt.nodes.new('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value = 3.2; ns.inputs['Detail'].default_value = 7
    cr = nt.nodes.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].position = .32; cr.color_ramp.elements[1].position = .7
    cr.color_ramp.elements[0].color = (.25, .235, .235, 1); cr.color_ramp.elements[1].color = (.36, .34, .335, 1)
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .1
    n2 = nt.nodes.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = 16; n2.inputs['Detail'].default_value = 4
    for a, c in ((tc.outputs['Object'], ns.inputs['Vector']), (tc.outputs['Object'], n2.inputs['Vector']), (ns.outputs[0], cr.inputs[0]), (cr.outputs[0], b.inputs['Base Color']), (n2.outputs[0], bp.inputs['Height']), (bp.outputs[0], b.inputs['Normal'])): nt.links.new(a, c)
    def rock(loc, s, seed):
        r = random.Random(seed); pts = []
        for i in range(19):
            z = 1 - 2 * (i + .5) / 19; a = i * 2.39996; q = math.sqrt(1 - z * z)
            p = Vector((math.cos(a) * q, math.sin(a) * q, z)); pts.append(p * r.uniform(.9, 1.12))
        me = bpy.data.meshes.new('m'); ob = bpy.data.objects.new('o', me); sc.collection.objects.link(ob)
        import bmesh; bm = bmesh.new()
        for p in pts: bm.verts.new((p.x * s[0], p.y * s[1], p.z * s[2]))
        bmesh.ops.convex_hull(bm, input=bm.verts); bmesh.ops.dissolve_limit(bm, angle_limit=.12, verts=bm.verts, edges=bm.edges); bm.to_mesh(me); bm.free()
        ob.location = loc; ob.rotation_euler = (0, 0, r.uniform(0, 6)); me.materials.append(mat)
        m = ob.modifiers.new('b', 'BEVEL'); m.width = .05; m.segments = 3; m.limit_method = 'ANGLE'; m.angle_limit = .2
        for f in me.polygons: f.use_smooth = False
    sets = [[((0, .1, .55), (1.0, .86, .82), 5), ((.72, -.55, .28), (.45, .4, .36), 9), ((-.72, -.5, .2), (.32, .3, .26), 12)],
            [((-.2, .1, .5), (.86, .84, .8), 21), ((.62, -.1, .38), (.6, .6, .56), 25), ((-.35, -.72, .18), (.36, .3, .27), 28)],
            [((.12, .12, .6), (.95, .82, .92), 33), ((-.7, -.25, .3), (.5, .5, .44), 37), ((.45, -.72, .2), (.38, .32, .28), 39)]][v]
    for loc, s, seed in sets: rock(loc, s, seed)
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (1, .95, .88, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .55
    def area(loc, e, size, col):
        l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.size = size; l.color = col; o = bpy.data.objects.new('l', l); sc.collection.objects.link(o); o.location = loc; o.rotation_euler = (-Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    area((-4, -1.5, 4.2), 620, 1.4, (1, .93, .82)); area((4, -3, 2), 70, 3, (.8, .88, 1))
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = 2.65; co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co)
    t = Vector((0, -.08, .42)); co.location = t + Vector((0, -6, 6.6)); co.rotation_euler = (t - co.location).to_track_quat('-Z', 'Y').to_euler(); sc.camera = co
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 96; sc.cycles.use_denoising = False; sc.render.film_transparent = True
    sc.render.resolution_x = sc.render.resolution_y = 384; sc.view_settings.view_transform = 'Standard'; sc.view_settings.exposure = -.15
    sc.render.filepath = f'{out}/rock{v + 1}.png'; bpy.ops.render.render(write_still=True)
