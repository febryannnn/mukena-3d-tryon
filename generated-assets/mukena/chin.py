import bpy, numpy as np
bpy.ops.wm.open_mainfile(filepath="/Users/farelfebryan/FP Grafkom/mukena-3d-tryon/generated-assets/mukena/mukena.blend")
m=bpy.data.objects["mannequin"].data
P=np.array([v.co[:] for v in m.vertices])
print("CHIN z  frontY  | halfwidth(at z)")
for z in np.arange(1.36,1.62,0.01):
    s=P[(abs(P[:,2]-z)<0.006)&(abs(P[:,0])<0.02)]
    w=P[(abs(P[:,2]-z)<0.006)&(P[:,1]<-0.02)]
    print(f"CHIN {z:.2f} {s[:,1].min() if len(s) else float('nan'):+.3f} | {abs(w[:,0]).max() if len(w) else float('nan'):.3f}")
