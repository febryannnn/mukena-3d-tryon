"""Ukuran pola datar telekung. Dipakai bersama oleh mukena_textures.py (tekstur) dan build_mukena_human.py (jaring kain).

Koordinat pola dalam meter, titik nol di tengah lubang wajah. theta = 0 ke arah dagu (depan), pi ke arah dahi (belakang).
x = r sin(theta), y = -r cos(theta).
"""
import math

HOLE = 0.082          # jari-jari lubang wajah
HALF = 1.25           # setengah sisi kanvas tekstur
LENGTHS = {           # panjang dari titik nol ke hem: (depan, samping, belakang)
    "batik": (0.86, 0.98, 1.16),
    "pita": (0.92, 0.94, 1.16),
    "taupe": (1.04, 1.07, 1.19),
    "rose": (1.00, 1.16, 1.28),
    "lavender": (1.00, 1.12, 1.18),
}


def hem(variant, theta):
    f, s, b = LENGTHS[variant]
    c = math.cos(theta)
    # parabola dalam cos(theta): nilai f di depan, s di samping, b di belakang
    return s + (f - b) / 2 * c + ((f + b) / 2 - s) * c * c
