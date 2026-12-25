import bpy,sys,math
sys.path.insert(0,'.'); from char import reset
from mathutils import Vector
W,H=7.56,13.44
def px(x,y): return (x/100-W/2, H/2-y/100)
def rr(x0,y0,x1,y1,r,n=14):
    P=[]; 
    for cx,cy,a in ((x1-r,y0+r,0),(x0+r,y0+r,90),(x0+r,y1-r,180),(x1-r,y1-r,270)):
        for i in range(n+1):
            t=math.radians(a+90*i/n); P.append(px(cx+r*math.cos(t),cy-r*math.sin(t)))
    return P
def curve(paths,ex,bev,z,m):
    c=bpy.data.curves.new('c','CURVE'); c.dimensions='2D'; c.fill_mode='BOTH'; c.extrude=ex; c.bevel_depth=bev; c.bevel_resolution=6
    for p in paths:
        s=c.splines.new('POLY'); s.points.add(len(p)-1); s.use_cyclic_u=True
        for q,v in zip(s.points,p): q.co=(v[0],v[1],0,1)
    o=bpy.data.objects.new('c',c); o.location.z=z; bpy.context.scene.collection.objects.link(o); c.materials.append(m); return o
def wmat(img,rot=0,scale=(1/7.0,1/7.0),off=(.5,.5),rough=.5):
    m=bpy.data.materials.new('m'); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; b=n['Principled BSDF']
    tc=n.new('ShaderNodeTexCoord'); mp=n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(*scale,1); mp.inputs['Rotation'].default_value=(0,0,rot); mp.inputs['Location'].default_value=(*off,0)
    t=n.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(img); t.extension='MIRROR'
    l.new(tc.outputs['Object'],mp.inputs[0]); l.new(mp.outputs[0],t.inputs[0]); l.new(t.outputs[0],b.inputs['Base Color'])
    b.inputs['Roughness'].default_value=rough; b.inputs['Coat Weight'].default_value=.08; b.inputs['Specular IOR Level'].default_value=.3
    bp=n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.10; bp.inputs['Distance'].default_value=.05; l.new(t.outputs[0],bp.inputs['Height']); l.new(bp.outputs[0],b.inputs['Normal'])
    return m
for k in sys.argv[1:]:
    s=reset(); s.cycles.samples=40
    bpy.context.scene.world.node_tree.nodes['Background'].inputs[1].default_value=.55
    fl=wmat(f'bl/wood_{k}.png',0,(1/7.4,1/11.),(.5,.5)); rim=wmat(f'bl/rim_{k}.png',0,(1/7.4,1/6.),(.3,.4),.42)
    I=(27,196,729,1163); O=(11,178,745,1181)
    curve([rr(*O,34),rr(*I,24)],.17,.05,.22,rim)
    base=curve([rr(O[0]+4,O[1]+4,O[2]-4,O[3]-4,30)],.05,0,-.10,fl)
    me=bpy.data.meshes.new_from_object(base.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(base)
    base=bpy.data.objects.new('base',me); base.location.z=-.10; bpy.context.scene.collection.objects.link(base)
    for xp in (.418,.5,.582):
        R=.34; bpy.ops.mesh.primitive_uv_sphere_add(radius=R,segments=64,ring_count=32,location=(*px(xp*756,.1934*1344),-.05+R-.10))
        sp=bpy.context.object; sp.data.materials.append(fl); bpy.ops.object.shade_smooth(); sp.hide_render=True
        md=base.modifiers.new('b','BOOLEAN'); md.object=sp; md.operation='DIFFERENCE'; md.solver='EXACT'
    d=bpy.data.lights.new('a','AREA'); d.energy=5200; d.size=4.0; d.color=(1,.95,.87); o=bpy.data.objects.new('a',d); o.location=(-13,15,22)
    o.rotation_euler=(-Vector(o.location)).to_track_quat('-Z','Y').to_euler(); s.collection.objects.link(o)
    c=bpy.data.cameras.new('c'); c.type='ORTHO'; c.ortho_scale=H; o=bpy.data.objects.new('c',c); o.location=(0,0,20); s.collection.objects.link(o); s.camera=o
    s.render.resolution_x=1080; s.render.resolution_y=1920; s.render.filepath=f'/home/claude/work/out/tray_{k}.png'; bpy.ops.render.render(write_still=True)
