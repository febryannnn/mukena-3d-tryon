"""Bentuk telekung dua mukena wanita, dibangun dari garis siluet yang diukur di foto rujukan.

Dipakai bersama oleh mukena_textures.py (melukis motif di posisi 3D yang sebenarnya) dan
build_mukena_human.py (membuat jaring). Hanya perlu numpy.

Koordinat: meter, Z ke atas, wajah menghadap -Y, +X = kanan gambar (kiri model).
theta = 0 ke arah dagu, 90 sisi kiri model, 180 dahi/belakang, 270 sisi kanan model.
Ukuran foto -> meter:
  batik: x = (px - 868) / 950,  z = 1.481 - (py - 185) / 950   (foto diperbesar 1662 px)
  pita : x = (px - 903) / 1350, z = 1.481 - (py - 232) / 1350  (foto diperbesar 1600 px)
"""
import numpy as np

FACE_Z, FACE_A, FACE_B = 1.481, 0.063, 0.085
# kedalaman permukaan wajah di sekeliling lubang (diukur dari mesh tubuh), per 20 derajat
_FACE_Y = [-0.084, -0.108, -0.101, -0.093, -0.088, -0.095, -0.108, -0.119, -0.126, -0.125]


def face_point(deg):
    d = deg % 360
    d = 360 - d if d > 180 else d
    y = float(np.interp(d, np.arange(0, 181, 20), _FACE_Y))
    th = np.radians(deg)
    return (FACE_A * np.sin(th), min(y, -0.075) - 0.012, FACE_Z - FACE_B * np.cos(th))


# Garis jari-jari penuntun: dari lis wajah (otomatis) sampai hem (titik terakhir).
KEYS = {
    "batik": {
        0:   [(0.004, -0.150, 1.350), (0.018, -0.175, 1.270), (0.038, -0.190, 1.120), (0.056, -0.192, 0.930), (0.070, -0.188, 0.740), (0.078, -0.180, 0.555)],
        20:  [(0.045, -0.145, 1.350), (0.080, -0.172, 1.240), (0.120, -0.188, 1.070), (0.150, -0.190, 0.880), (0.175, -0.188, 0.720), (0.195, -0.180, 0.572)],
        45:  [(0.082, -0.130, 1.360), (0.125, -0.150, 1.230), (0.180, -0.170, 1.060), (0.240, -0.172, 0.900), (0.290, -0.170, 0.770), (0.315, -0.160, 0.690)],
        70:  [(0.095, -0.100, 1.375), (0.140, -0.105, 1.240), (0.195, -0.120, 1.100), (0.270, -0.135, 1.000), (0.350, -0.140, 0.935), (0.400, -0.135, 0.865)],
        90:  [(0.092, -0.045, 1.420), (0.120, -0.040, 1.310), (0.168, -0.050, 1.180), (0.205, -0.070, 1.085), (0.320, -0.095, 1.080), (0.450, -0.115, 1.076)],
        135: [(0.068, -0.075, 1.600), (0.095, 0.000, 1.560), (0.108, 0.075, 1.370), (0.165, 0.105, 1.180), (0.220, 0.125, 0.950), (0.260, 0.140, 0.640)],
        180: [(0.000, -0.085, 1.632), (0.000, -0.010, 1.642), (0.000, 0.085, 1.555), (0.000, 0.115, 1.380), (0.000, 0.150, 1.150), (0.000, 0.185, 0.880), (0.000, 0.220, 0.500)],
        225: [(-0.068, -0.075, 1.600), (-0.098, 0.000, 1.560), (-0.115, 0.075, 1.370), (-0.185, 0.105, 1.180), (-0.260, 0.125, 0.920), (-0.290, 0.140, 0.600)],
        270: [(-0.092, -0.045, 1.420), (-0.128, -0.040, 1.300), (-0.215, -0.050, 1.160), (-0.315, -0.070, 1.010), (-0.420, -0.095, 0.900), (-0.508, -0.115, 0.818)],
        290: [(-0.095, -0.100, 1.375), (-0.150, -0.105, 1.240), (-0.230, -0.125, 1.060), (-0.305, -0.140, 0.880), (-0.370, -0.148, 0.690)],
        315: [(-0.082, -0.130, 1.360), (-0.130, -0.150, 1.240), (-0.195, -0.168, 1.060), (-0.240, -0.172, 0.860), (-0.255, -0.165, 0.610)],
        340: [(-0.045, -0.145, 1.350), (-0.068, -0.172, 1.240), (-0.095, -0.188, 1.060), (-0.105, -0.190, 0.840), (-0.100, -0.182, 0.575)],
    },
    "pita": {
        0:   [(0.000, -0.150, 1.350), (0.006, -0.180, 1.260), (0.020, -0.195, 1.100), (0.040, -0.195, 0.880), (0.055, -0.192, 0.650), (0.065, -0.190, 0.400)],
        45:  [(0.082, -0.130, 1.360), (0.125, -0.155, 1.240), (0.165, -0.175, 1.080), (0.190, -0.178, 0.860), (0.210, -0.175, 0.620), (0.230, -0.170, 0.395)],
        90:  [(0.095, -0.060, 1.410), (0.145, -0.050, 1.300), (0.220, -0.045, 1.150), (0.250, -0.045, 1.010), (0.262, -0.045, 0.780), (0.290, -0.045, 0.400)],
        135: [(0.068, -0.070, 1.602), (0.098, 0.010, 1.560), (0.112, 0.080, 1.370), (0.175, 0.100, 1.150), (0.215, 0.120, 0.850), (0.240, 0.140, 0.390)],
        180: [(0.000, -0.085, 1.636), (0.000, -0.005, 1.646), (0.000, 0.100, 1.570), (0.000, 0.120, 1.380), (0.000, 0.140, 1.150), (0.000, 0.170, 0.850), (0.000, 0.200, 0.370)],
        225: [(-0.085, -0.070, 1.605), (-0.125, 0.010, 1.560), (-0.135, 0.085, 1.390), (-0.215, 0.100, 1.150), (-0.270, 0.115, 0.850), (-0.270, 0.135, 0.390)],
        270: [(-0.100, -0.070, 1.440), (-0.170, -0.045, 1.335), (-0.285, -0.045, 1.200), (-0.340, -0.050, 1.040), (-0.358, -0.050, 0.930), (-0.335, -0.070, 0.840), (-0.330, -0.070, 0.700), (-0.330, -0.070, 0.400)],
        315: [(-0.082, -0.130, 1.360), (-0.150, -0.150, 1.240), (-0.228, -0.158, 1.080), (-0.248, -0.158, 0.930), (-0.232, -0.165, 0.700), (-0.215, -0.175, 0.395)],
    },
}


def _smooth_line(pts, n):
    """Catmull-Rom lewat semua titik, lalu diambil ulang merata menurut panjang busur."""
    p = np.array(pts, float)
    ext = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    t = np.linspace(0, 1, 24, endpoint=False)[:, None]
    out = []
    for i in range(1, len(ext) - 2):
        a, b, c, d = ext[i - 1:i + 3]
        out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - 3 * c + d - a) * t ** 3))
    line = np.vstack(out + [p[-1:]])
    acc = np.r_[0, np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))]
    s = np.linspace(0, acc[-1], n)
    return np.stack([np.interp(s, acc, line[:, k]) for k in range(3)], axis=1)


def _periodic_pchip(x, y, xi):
    """Interpolasi periodik (360 derajat) yang tidak melampaui titik kunci; y: (K, ...)."""
    x = np.array(x, float)
    xx = np.r_[x[-2] - 360, x[-1] - 360, x, x[0] + 360, x[1] + 360]
    yy = np.concatenate([y[-2:], y, y[:2]])
    h = np.diff(xx)
    h_ = h.reshape((-1,) + (1,) * (y.ndim - 1))
    d = np.diff(yy, axis=0) / h_
    m = np.zeros_like(yy)
    same = d[:-1] * d[1:] > 0
    with np.errstate(divide="ignore", invalid="ignore"):
        w1, w2 = 2 * h_[1:] + h_[:-1], h_[1:] + 2 * h_[:-1]
        hm = (w1 + w2) / (w1 / d[:-1] + w2 / d[1:])
    # campur dengan kemiringan rata-rata supaya lengkungnya tidak persegi
    avg = (d[:-1] * h_[1:] + d[1:] * h_[:-1]) / (h_[1:] + h_[:-1])
    m[1:-1] = np.where(same, np.nan_to_num(hm), avg * 0.35)
    xi = np.asarray(xi, float) % 360
    k = np.clip(np.searchsorted(xx, xi, side="right") - 1, 0, len(xx) - 2)
    t = ((xi - xx[k]) / h[k]).reshape((-1,) + (1,) * (y.ndim - 1))
    hk = h[k].reshape((-1,) + (1,) * (y.ndim - 1))
    t2, t3 = t * t, t * t * t
    return ((2 * t3 - 3 * t2 + 1) * yy[k] + (t3 - 2 * t2 + t) * hk * m[k]
            + (-2 * t3 + 3 * t2) * yy[k + 1] + (t3 - t2) * hk * m[k + 1])


def grid(variant, nt, ns, folds=True):
    """Titik jaring (nt+1, ns+1, 3). Kolom 0..nt = theta 180..540 (sambungan di belakang), baris 0 = lis wajah."""
    keys = sorted(KEYS[variant])
    lines = np.stack([_smooth_line([face_point(k)] + KEYS[variant][k], ns + 1) for k in keys])
    theta = 180 + 360 * np.arange(nt + 1) / nt
    g = _periodic_pchip(keys, lines, theta)
    # baris pertama tepat mengikuti oval wajah
    ring = np.array([face_point(t) for t in theta])
    s = np.linspace(0, 1, ns + 1)
    g += (ring - g[:, 0])[:, None, :] * np.clip(1 - s / 0.15, 0, 1)[None, :, None]
    if folds:
        th = np.radians(theta)[:, None]
        grow = np.clip((s[None, :] - 0.22) / 0.78, 0, 1) ** 1.3
        if variant == "batik":          # kain tebal: sedikit lipatan lebar
            amp = 0.010 * np.sin(th * 7 + 0.6) + 0.004 * np.sin(th * 15 + 2.0)
        else:                           # katun jatuh: lipatan tegak lebih jelas
            amp = 0.020 * np.sin(th * 9 + 0.4) + 0.007 * np.sin(th * 17 + 1.7)
        amp = amp * grow * np.clip((np.abs(np.angle(np.exp(1j * th))) - 0.16) / 0.3, 0, 1)
        radial = g[..., :2] - np.array([0.0, -0.02])
        radial /= np.linalg.norm(radial, axis=2, keepdims=True) + 1e-9
        g[..., :2] += radial * amp[..., None]
        if variant == "pita":           # jahitan serut dan sanggul di belakang kepala
            back = np.clip((-np.cos(th) - 0.15) * 1.4, 0, 1)
            ridge = (0.004 * np.exp(-((s[None, :] - 0.105) / 0.018) ** 2) * -1
                     + 0.008 * np.exp(-((s[None, :] - 0.055) / 0.035) ** 2)) * back
            out = g - np.array([0.0, -0.03, 1.49])
            out /= np.linalg.norm(out, axis=2, keepdims=True) + 1e-9
            g += out * ridge[..., None]
            # sanggul: gembung membulat di belakang-atas sisi kiri gambar
            d2 = ((g - np.array([-0.11, -0.02, 1.525])) ** 2).sum(axis=2)
            g += np.array([-0.8, 0.2, 0.25]) * (0.048 * np.exp(-d2 / 0.072 ** 2))[..., None]
    return g
