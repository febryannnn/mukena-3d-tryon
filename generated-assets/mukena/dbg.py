import re,sys
src=open("scripts/build_model.py").read().split("# ---------- 6. Permukaan")[0]
__file__="/Users/farelfebryan/FP Grafkom/mukena-3d-tryon/scripts/build_model.py"
exec(compile(src,"b","exec"))
print("z  AX  ARMX  CY  BY | targetA reqA telA | targetB reqB telB | rokA rokB")
for z in np.arange(0.0,1.71,0.1):
    i=int(round(z/0.01)); i=min(i,len(ZS)-1)
    ta=interp_pts(z,TEL_PTS)
    print(f"{z:.2f} {AX[i]:.3f} {ARM_X[i]:.3f} {CY[i]:+.3f} {BY[i]:.3f} | {ta[0]:.3f} {req_A[i]:.3f} {tel_A[i]:.3f} | {ta[1]:.3f} {req_B[i]:.3f} {tel_B[i]:.3f} | {rok_A[i]:.3f} {rok_B[i]:.3f}")
