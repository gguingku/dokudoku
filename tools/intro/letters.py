"""인트로 글자(도, 쿠, D o k u)를 도토리와 같은 말랑한 장난감 느낌으로 3D 렌더한다.
필요: pip install bpy scikit-image numpy.  python3 letters.py <낼 폴더> <크기px> <샘플> 이름[,이름...]
위쪽 닿소리는 도토리 모자 색, 아래 홀소리는 도토리 몸 색. 이름 끝의 _b는 눈 감은 그림.
이름: do1 ku1 (+_b) do2 ku2, D o k u, D1 o1(잎 달린 것), cloud puff1 puff2 leaf1~3"""
import bpy, sys, math, numpy as np
from skimage import measure
out, SIZE, SPP, names = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4].split(',')
rng = np.random.default_rng(3)
def lin(h): return tuple(((c/255+.055)/1.055)**2.4 if c/255>.04045 else c/255/12.92 for c in bytes.fromhex(h))+(1,)
CAP, BODY, LEAF, STEM = lin('C06A34'), lin('FFD680'), lin('86BE2E'), lin('A65A2A')

# ---- 모양: 굵기가 다른 알약들을 부드럽게 이어 붙인다 ----
def field(P, segs, k):
    acc = None
    for (ax, az, ra, bx, bz, rb, y) in segs:
        a = np.array([ax, y, az]); d = np.array([bx-ax, 0, bz-az]); L = max(d@d, 1e-9)
        t = np.clip(((P-a)@d)/L, 0, 1); q = P-a-t[..., None]*d
        e = np.exp(-(np.linalg.norm(q, axis=-1)-(ra+(rb-ra)*t))/k); acc = e if acc is None else acc+e
    return -k*np.log(acc)
def mesh(name, segs, k=.045, step=.02, flat=.92):
    segs = [(*q, 0)[:7] for q in segs]; s = np.array(segs); r = s[:, [2, 5]].max()+.12
    lo = np.array([min(s[:, 0].min(), s[:, 3].min())-r, -r, min(s[:, 1].min(), s[:, 4].min())-r])
    hi = np.array([max(s[:, 0].max(), s[:, 3].max())+r, r, max(s[:, 1].max(), s[:, 4].max())+r])
    lo -= [.00731, .00417, .00853]; ax = [np.arange(lo[i], hi[i], step) for i in range(3)]  # 격자와 면이 딱 겹치면 줄무늬가 생긴다
    F = field(np.stack(np.meshgrid(*ax, indexing='ij'), -1), segs, k)
    v, f, _, _ = measure.marching_cubes(F, 0, spacing=(step,)*3); v += lo; v[:, 1] *= flat
    m = bpy.data.meshes.new(name); m.from_pydata(v.tolist(), [], f[:, ::-1].tolist()); m.update()
    for p in m.polygons: p.use_smooth = True
    o = bpy.data.objects.new(name, m); bpy.context.collection.objects.link(o); return o

# ---- 재질: 매끈하고 무광인 말랑한 점토 ----
def clay(name, col, sss=.25, cheeks=(), split=None, rough=.5):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Roughness'].default_value = rough; b.inputs['Specular IOR Level'].default_value = .28
    b.inputs['Subsurface Weight'].default_value = sss; b.inputs['Subsurface Radius'].default_value = (.25, .12, .06); b.inputs['Subsurface Scale'].default_value = .35
    b.inputs['Sheen Weight'].default_value = .15; b.inputs['Sheen Roughness'].default_value = .5
    geo = nt.nodes.new('ShaderNodeNewGeometry'); rgb = nt.nodes.new('ShaderNodeRGB'); rgb.outputs[0].default_value = col; cur = rgb.outputs[0]
    def mix(fac, c):
        nonlocal cur
        x = nt.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; nt.links.new(fac, x.inputs[0]); nt.links.new(cur, x.inputs[6]); x.inputs[7].default_value = c; cur = x.outputs[2]
    def math2(op, a, bb):
        n = nt.nodes.new('ShaderNodeMath'); n.operation = op; n.use_clamp = False
        for i, z in enumerate((a, bb)):
            if isinstance(z, (int, float)): n.inputs[i].default_value = z
            elif z is not None: nt.links.new(z, n.inputs[i])
        return n.outputs[0]
    def ramp(v, a, z):
        n = nt.nodes.new('ShaderNodeMapRange'); n.interpolation_type = 'SMOOTHSTEP'; nt.links.new(v, n.inputs[0]); n.inputs[1].default_value = a; n.inputs[2].default_value = z; return n.outputs[0]
    sep = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(geo.outputs['Position'], sep.inputs[0])
    if split is not None:  # 위는 모자, 아래는 몸
        w = math2('MULTIPLY', math2('MULTIPLY', sep.outputs[0], sep.outputs[0]), -.05); mix(ramp(math2('SUBTRACT', sep.outputs[2], math2('ADD', w, split)), -.012, .012), CAP)
    for (cx, cz, rx, rz) in cheeks:
        dx = math2('DIVIDE', math2('SUBTRACT', sep.outputs[0], cx), rx); dz = math2('DIVIDE', math2('SUBTRACT', sep.outputs[2], cz), rz)
        d = math2('SQRT', math2('ADD', math2('MULTIPLY', dx, dx), math2('MULTIPLY', dz, dz)), None)
        inv = math2('MULTIPLY', math2('SUBTRACT', 1, ramp(d, .55, 1.1)), .8); mix(inv, lin('FF8F78'))
    nt.links.new(cur, b.inputs['Base Color']); return m
def plain(name, col, rough=.25, emit=0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = col; b.inputs['Roughness'].default_value = rough
    if emit: b.inputs['Emission Color'].default_value = col; b.inputs['Emission Strength'].default_value = emit
    return m
def ball(loc, sc, mat, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, location=loc, scale=sc, rotation=rot); o = bpy.context.object; bpy.ops.object.shade_smooth(); o.data.materials.append(mat); return o
def line(pts, r, mat):
    c = bpy.data.curves.new('l', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 6; c.use_fill_caps = True; c.resolution_u = 16
    s = c.splines.new('NURBS'); s.points.add(len(pts)-1); s.use_endpoint_u = True; s.order_u = 3
    for p, q in zip(s.points, pts): p.co = (*q, 1)
    o = bpy.data.objects.new('l', c); bpy.context.collection.objects.link(o); c.materials.append(mat)
    for q in (pts[0], pts[-1]): ball(q, (r,)*3, mat)

def face(cx, cz, R, w, kind, mats, flat=.92):
    dark, white = mats
    surf = lambda x, z: -flat*math.sqrt(max(R*R-(z-cz)**2, 0))  # 알약 몸통의 앞면
    e = R*.27
    for s in (-1, 1):
        x = cx+s*w; z = cz+R*.19
        if kind == 'open' :
            ball((x, surf(x, z)+.012, z), (e, .035, e*1.06), dark); ball((x+e*.32, surf(x, z)-.022, z+e*.38), (e*.36, .012, e*.36), white); ball((x-e*.3, surf(x, z)-.021, z-e*.36), (e*.17, .01, e*.17), white)
        else:
            up = 1 if kind == 'happy' else -1
            line([(x+u*e*1.05, surf(x, z+up*(1-u*u)*e*.9)-.008, z-up*e*.35+up*(1-u*u)*e*.95) for u in np.linspace(-1, 1, 9)], .03, dark)
    mz = cz-R*.1; m = R*.2
    pts = [(cx+u*m*2, 0, mz-m*.62*abs(math.sin(math.pi*u))) for u in np.linspace(-1, 1, 17)]
    line([(x, surf(x, z)-.008, z) for x, _, z in pts], .027, dark)

arc = lambda cx, cz, rx, rz, r, a0, a1, n: [(cx+rx*math.cos(a), cz+rz*math.sin(a), r, cx+rx*math.cos(b), cz+rz*math.sin(b), r) for a, b in zip(np.linspace(a0, a1, n+1)[:-1], np.linspace(a0, a1, n+1)[1:])]
S = {  # x, z, 굵기 -> x, z, 굵기. 제이스가 준 '복슬복슬 도쿠도쿠' 그림의 비율을 그대로 옮겼다
 'do': dict(cap=[(-.70,.75,.46,.88,.76,.445),(-.63,.62,.52,-.63,-.1,.51),(-.66,-.21,.40,.97,-.23,.385)], body=[(-.86,-1.06,.53,.86,-1.06,.53),(0,-.72,.33,0,-1.0,.34,-.2)], face=(0,-1.06,.53,.48)),
 'ku': dict(cap=[(-.88,1.05,.45,.68,1.07,.46),(.62,.95,.52,.63,.22,.51),(-.92,.09,.37,.70,.10,.39)], body=[(-.95,-.68,.51,.95,-.68,.51),(0,-1.0,.40,0,-1.11,.42,-.12)], face=(0,-.68,.51,.48)),
 'D': dict(all=[(-.60,.92,.47,-.60,-.92,.46),(-.6,.92,.46,-.1,.92,.46),(-.6,-.92,.46,-.1,-.92,.46)]+arc(-.12, 0, .96, .92, .46, -math.pi/2, math.pi/2, 14), split=.2, k=.03),
 'k': dict(all=[(-.52,1.0,.46,-.52,-.92,.46),(-.3,-.2,.38,.56,.40,.43),(-.05,-.1,.38,.62,-.92,.45)], split=.18),
 'o': dict(all=arc(0, -.32, .72, .66, .45, 0, 2*math.pi, 28), split=.02, k=.02),
 'u': dict(all=[(-.66,.36,.45,-.66,-.32,.45),(.66,.36,.45,.66,-.32,.45)]+arc(0, -.32, .66, .6, .45, 0, -math.pi, 14), split=.02, k=.022),
}
def cloud(seed, w, h, n, r0, inner):  # 크기가 다른 솜뭉치를 겹쳐 쌓은 구름
    g = np.random.default_rng(seed); m = clay('cloud', lin('F3EEE8'), .35, rough=.9); seg = []
    for i in range(n):
        a = 2*math.pi*(i+g.uniform(-.2, .2))/n; r = r0*g.uniform(.8, 1.25); seg.append((w*math.cos(a), h*math.sin(a), r, g.uniform(-.05, .1)))
    for i in range(inner):
        a = g.uniform(0, 2*math.pi); q = math.sqrt(g.uniform(0, .8)); r = r0*g.uniform(1, 1.5); seg.append((w*q*math.cos(a), h*q*math.sin(a), r, g.uniform(-.1, .15)))
    seg.append((0, 0, h*.95, .5))
    st = .03; pad = r0*1.6; ax = [np.arange(-w-pad, w+pad, st), np.arange(-1.1, 1.6, st), np.arange(-h-pad, h+pad, st)]
    P = np.stack(np.meshgrid(*ax, indexing='ij'), -1); F = 0
    for (x, z, r, y) in seg: F = F+np.exp(-(np.linalg.norm((P-[x, y, z])*[1, 1, 1], axis=-1)-r)/.028)
    v, f, _, _ = measure.marching_cubes(-.028*np.log(F+1e-30), 0, spacing=(st,)*3); v += [q[0] for q in ax]; me = bpy.data.meshes.new('c'); me.from_pydata(v.tolist(), [], f[:, ::-1].tolist()); me.update()
    for q in me.polygons: q.use_smooth = True
    o = bpy.data.objects.new('c', me); bpy.context.collection.objects.link(o); me.materials.append(m)
    for l in bpy.data.lights: l.energy *= .72
def build(n):
    if n.startswith('leaf'):  # 통통한 단풍잎
        a = [(0, -1.2, .07, 0, -.6, .09), (0, -.55, .3, 0, .75, .16)]
        for x, z, r in ((.62, -.35, .2), (.72, .12, .2), (.45, .55, .17)): a += [(0, z-.28, .26, s*x, z, r) for s in (-1, 1)]
        o = mesh('leaf', a, .04, .03, .22); o.rotation_euler = (.25, .5, .45); o.data.materials.append(clay('leaf', lin({'1': 'F2B233', '2': 'E2702F', '3': 'CF4636'}[n[-1]]), .2)); return
    if n == 'cloud': return cloud(5, 1.18, .9, 14, .38, 12)
    if n == 'puff1': return cloud(2, .95, .22, 8, .36, 5)
    if n == 'puff2': return cloud(9, .7, .16, 6, .36, 4)
    key = n.split('_')[0]; blink = n.endswith('_b'); kind = 'open'
    base = key.rstrip('12'); g = S[base]
    dark, white = plain('dark', lin('2E1A14'), .22), plain('white', (1, 1, 1, 1), .3, .6)
    if 'all' in g:
        mesh('all', g['all'], g.get('k', .05)).data.materials.append(clay('two', BODY, split=g['split']))
    else:
        cx, cz, R, w = g['face']
        mesh('cap', g['cap'], .025).data.materials.append(clay('cap', CAP, .12))
        mesh('body', g['body'], .022).data.materials.append(clay('body', BODY, .3, cheeks=[(cx+s*(w+.28), cz-.06, .155, .105) for s in (-1, 1)]))
        if blink: kind = 'closed'
        elif key.endswith('2'): kind = 'happy'
        face(cx, cz, R, w, kind, (dark, white))
    if key in ('do1', 'do2', 'D1', 'o1'):  # 꼭지와 잎
        x, z = {'D1': (-.1, 1.33), 'o1': (0, .75)}.get(key, (.02, 1.17))
        mesh('stem', [(x, z, .17, x+.02, z+.2, .165)], .03, .012).data.materials.append(clay('stem', STEM, .1))
        l = ball((x+.49, -.04, z+.235), (.33, .2, .22), clay('leaf', LEAF, .2), (0, -.45, 0))
        for v in l.data.vertices: v.co.z *= (1-.35*max(v.co.x, 0)); v.co.x *= 1.08

def setup():
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = lin('FFF1DC'); w.node_tree.nodes['Background'].inputs[1].default_value = .62
    def area(loc, size, power, col):
        l = bpy.data.lights.new('a', 'AREA'); l.size = size; l.energy = power; l.color = lin(col)[:3]; o = bpy.data.objects.new('a', l); o.location = loc; bpy.context.collection.objects.link(o)
        import mathutils; o.rotation_euler = (mathutils.Vector((0, 0, 0))-mathutils.Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    soft = n[:2] in ('le', 'cl', 'pu'); w.node_tree.nodes['Background'].inputs[1].default_value = .62 if soft else .5; area((-3.2, -4.2, 5) if soft else (-2.6, -3.2, 5.6), 3.2, 330 if soft else 430, 'FFF4E2'); area((4, -5, .5), 5, 60, 'FFE3C2'); area((1.5, 4, 3.5), 3, 160, 'FFE9B8'); area((0, -3.5, -4.5), 4, 90, 'FFD9A8')
    c = bpy.data.cameras.new('c'); c.type = 'PERSP'; c.lens = 85 if n[:2] in ('le', 'cl', 'pu') else 78; o = bpy.data.objects.new('c', c); bpy.context.collection.objects.link(o); o.location = (0, -8.2, .12 if n[:2] in ('le', 'cl', 'pu') else 0); o.rotation_euler = (math.pi/2, 0, 0); c.sensor_width = 36; sc.camera = o
    sc.render.engine = 'CYCLES'; sc.cycles.samples = SPP; sc.cycles.use_denoising = True; sc.render.film_transparent = True; sc.view_settings.view_transform = 'Standard'
    sc.render.resolution_x = sc.render.resolution_y = SIZE; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; return sc
for n in names:
    sc = setup(); build(n); sc.render.filepath = f'{out}/{n}.png'; bpy.ops.render.render(write_still=True)
