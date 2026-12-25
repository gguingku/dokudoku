import bpy,math,sys
sys.path.insert(0,'.'); from char import *
reset(); light((-3,-6,6),3,560); light((5,-6,0),5,90,(1,.85,.7)); cam(2.35)
bpy.context.scene.world.node_tree.nodes['Background'].inputs[1].default_value=.6
import bmesh
me=bpy.data.meshes.new('s'); P=[]
for i in range(10):
    r=1.0 if i%2==0 else .56; a=math.pi/2+i*math.pi/5; P.append((r*math.cos(a),0,r*math.sin(a)))
V=P+[(0,-.42,0),(0,.42,0)]; F=[]
for i in range(10): F+= [(i,(i+1)%10,10),((i+1)%10,i,11)]
me.from_pydata(V,[],F); o=bpy.data.objects.new('s',me); bpy.context.scene.collection.objects.link(o)
bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bm.free()
b=o.modifiers.new('b','BEVEL'); b.width=.13; b.segments=6; b.limit_method='NONE'
s=o.modifiers.new('s','SUBSURF'); s.render_levels=2
for p in me.polygons: p.use_smooth=True
m=bpy.data.materials.new('g'); m.use_nodes=True; q=m.node_tree.nodes['Principled BSDF']; q.inputs['Base Color'].default_value=(.90,.50,.09,1); q.inputs['Roughness'].default_value=.33; q.inputs['Metallic'].default_value=.15; q.inputs['Coat Weight'].default_value=.4
me.materials.append(m); render('/home/claude/work/out/star.png',256)
