# The stallion, step 2b: how much open sky each spot of the horse sees.   python -I shade.py workdir
import bpy, sys, json, numpy as np
w = sys.argv[-1]; d = np.load(w + '/shape.npz'); P, F, uv = d['P'], d['F'], d['uv']; bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
me = bpy.data.meshes.new('h'); me.from_pydata(np.c_[P[:, 0], -P[:, 2], P[:, 1]].tolist(), [], F.tolist()); me.uv_layers.new().data.foreach_set('uv', uv[F.ravel()].ravel()); me.polygons.foreach_set('use_smooth', [True] * len(F)); o = bpy.data.objects.new('h', me); sc.collection.objects.link(o)
im = bpy.data.images.new('ao', 1024, 1024); m = bpy.data.materials.new('m'); m.use_nodes = True; t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = im; m.node_tree.nodes.active = t; me.materials.append(m); bpy.context.view_layer.objects.active = o; o.select_set(True)
wd = bpy.data.worlds.new('w'); sc.world = wd; wd.light_settings.distance = .5; sc.render.engine = 'CYCLES'; sc.cycles.samples = 32; sc.render.bake.margin = 12; bpy.ops.object.bake(type='AO'); im.filepath_raw = w + '/ao.png'; im.file_format = 'PNG'; im.save()
