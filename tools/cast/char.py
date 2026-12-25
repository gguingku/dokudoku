import bpy,math,sys,mathutils
from mathutils import Vector
S=bpy.context.scene
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s=bpy.context.scene; s.render.engine='CYCLES'; s.cycles.samples=96; s.cycles.use_denoising=True; s.cycles.device='CPU'
    s.render.film_transparent=True; s.view_settings.view_transform='Standard'; s.render.image_settings.file_format='PNG'; s.render.image_settings.color_mode='RGBA'
    w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(1,.95,.88,1); w.node_tree.nodes['Background'].inputs[1].default_value=.42
    return s
def light(loc,size,e,col=(1,.96,.9)):
    d=bpy.data.lights.new('a','AREA'); d.energy=e; d.size=size; d.color=col; o=bpy.data.objects.new('a',d); o.location=loc
    o.rotation_euler=(Vector((0,0,0))-Vector(loc)).to_track_quat('-Z','Y').to_euler(); bpy.context.scene.collection.objects.link(o)
def cam(scale,z=0):
    c=bpy.data.cameras.new('c'); c.type='ORTHO'; c.ortho_scale=scale; o=bpy.data.objects.new('c',c); o.location=(0,-10,z+1.4)
    o.rotation_euler=(Vector((0,0,z))-o.location).to_track_quat('-Z','Y').to_euler(); bpy.context.scene.collection.objects.link(o); bpy.context.scene.camera=o
def mat(img,rough=.42,coat=.14,scale=(.5,.5,.5),bump=.05,rot=(0,0,0)):
    m=bpy.data.materials.new('m'); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; b=n['Principled BSDF']
    tc=n.new('ShaderNodeTexCoord'); mp=n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=scale; mp.inputs['Rotation'].default_value=rot; mp.inputs['Location'].default_value=(.5,.5,.5)
    t=n.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(img); t.projection='BOX'; t.projection_blend=.35
    l.new(tc.outputs['Object'],mp.inputs[0]); l.new(mp.outputs[0],t.inputs[0]); l.new(t.outputs[0],b.inputs['Base Color'])
    b.inputs['Roughness'].default_value=rough; b.inputs['Coat Weight'].default_value=coat; b.inputs['Specular IOR Level'].default_value=.32; b.inputs['Coat Roughness'].default_value=.25
    ns=n.new('ShaderNodeTexNoise'); ns.inputs['Scale'].default_value=5; bp=n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=bump; bp.inputs['Distance'].default_value=.25
    l.new(tc.outputs['Object'],ns.inputs['Vector']); l.new(ns.outputs[0],bp.inputs['Height']); l.new(bp.outputs[0],b.inputs['Normal'])
    return m
def lathe(prof,m,seg=96):
    import bmesh
    me=bpy.data.meshes.new('l'); vs=[];fs=[]
    for r,z in prof:
        for i in range(seg):
            a=2*math.pi*i/seg; vs.append((r*math.cos(a),r*math.sin(a),z))
    for j in range(len(prof)-1):
        for i in range(seg): fs.append((j*seg+i,j*seg+(i+1)%seg,(j+1)*seg+(i+1)%seg,(j+1)*seg+i))
    me.from_pydata(vs,[],fs); me.validate(); o=bpy.data.objects.new('l',me); bpy.context.scene.collection.objects.link(o); me.materials.append(m)
    bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-4); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth=True
    return o
def spline(pts,n=60):
    # Catmull-Rom
    out=[]; P=[pts[0]]+pts+[pts[-1]]
    for i in range(1,len(P)-2):
        for k in range(n//(len(pts)-1)+1):
            t=k/(n//(len(pts)-1)+1); a,b,c,d=P[i-1],P[i],P[i+1],P[i+2]
            out.append(tuple(max(0,.5*((2*b[j])+(-a[j]+c[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(-a[j]+3*b[j]-3*c[j]+d[j])*t**3)) if j==0 else .5*((2*b[j])+(-a[j]+c[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(-a[j]+3*b[j]-3*c[j]+d[j])*t**3) for j in (0,1)))
    out.append(pts[-1]); return out
def blob(parts,m,res=.02):
    mb=bpy.data.metaballs.new('b'); mb.resolution=res; mb.render_resolution=res; mb.threshold=.1
    for (x,y,z,r,sx,sy,sz) in parts:
        e=mb.elements.new(type='ELLIPSOID'); e.co=(x,y,z); e.radius=r*1.55; e.size_x,e.size_y,e.size_z=sx,sy,sz; e.stiffness=2
    o=bpy.data.objects.new('b',mb); bpy.context.scene.collection.objects.link(o); mb.materials.append(m); return o
def lights():
    light((-4,-6,6.5),3.2,400); light((5,-6,1),6,70,(1,.86,.74)); light((1,5,5),3,120)
def render(path,w,h=None):
    s=bpy.context.scene; s.render.resolution_x=w; s.render.resolution_y=h or w; s.render.filepath=path; bpy.ops.render.render(write_still=True)
if __name__=='__main__':
    which=sys.argv[1:]
    if 'acorn' in which:
        reset(); lights(); cam(2.7)
        nut=lathe(spline([(0,-1.10),(.07,-1.07),(.13,-1.0),(.44,-.88),(.76,-.55),(.92,-.08),(.93,.35),(.82,.62),(0,.66)]),mat('bl/wood_maple.png',scale=(.42,.42,.42)))
        cap=lathe(spline([(0,.20),(.80,.20),(.98,.17),(1.07,.27),(1.04,.48),(.88,.78),(.58,.99),(.22,1.08),(.0,1.09)],120),mat('bl/wood_cap.png',.45,.14,(.45,.45,.45),.16))
        stem=lathe(spline([(.17,1.0),(.155,1.15),(.17,1.26),(.185,1.30),(.16,1.335),(0,1.34)]),mat('bl/wood_cap.png',.5,.2,(.45,.45,.45),.1)); stem.rotation_euler=(0,.09,0)
        for o in (nut,cap,stem): o.location.z-=.1
        render('/home/claude/work/out/acorn.png',640)
    if 'hand' in which:
        reset(); lights(); cam(2.2); m=mat('bl/wood_maple.png',scale=(.3,.3,.3))
        blob([(0,0,-.18,.44,1,.75,1.0),(.03,0,.30,.40,.98,.75,1.0),(-.47,-.05,.0,.21,1.2,.7,.75)],m)
        render('/home/claude/work/out/hand.png',256)
    if 'fist' in which:
        reset(); lights(); cam(2.2); m=mat('bl/wood_maple.png',scale=(.3,.3,.3))
        blob([(0,0,0,.55,1,.85,.92),(-.30,-.3,.20,.24,1.1,.9,.8)],m); render('/home/claude/work/out/fist.png',256)
    if 'foot' in which:
        reset(); lights(); cam(2.4); m=mat('bl/wood_maple.png',scale=(.3,.3,.3))
        blob([(-.18,0,-.06,.50,1.2,1,.66),(.30,0,.02,.42,.95,1,.85)],m); render('/home/claude/work/out/foot.png',256)
