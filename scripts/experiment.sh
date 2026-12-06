#!/bin/bash
# Mulai percobaan baru dari desain yang disetujui, TANPA menyentuh model utama.
#   scripts/experiment.sh <nama>
# Membuat generated-assets/experiments/<nama>/ berisi salinan skrip (build_model.py) yang menulis semua hasilnya
# (GLB, tekstur, .blend) ke folder itu saja. Ubah salinan itu sesuka hati, lalu jalankan lagi:
#   ROOT_DIR=... MUKENA_OUT=<folder> blender -b --python <folder>/build_model.py   (perintah persisnya dicetak di bawah)
# base_mukena.glb dan scripts/build_model.py tidak pernah diubah oleh percobaan.
set -e
NAME="${1:?pakai: scripts/experiment.sh <nama>}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DIR="$ROOT/generated-assets/experiments/$NAME"
[ -e "$DIR" ] && { echo "sudah ada: $DIR (pakai nama lain)"; exit 1; }
mkdir -p "$DIR/textures"
# salinan skrip dengan ROOT dikunci ke proyek ini (supaya assets-src tetap ditemukan dari folder percobaan)
sed "s|^ROOT = .*|ROOT = \"$ROOT\"|" "$ROOT/scripts/build_model.py" > "$DIR/build_model.py"
cp "$ROOT/public/textures/uv_info-base.json" "$DIR/textures/" 2>/dev/null || true
echo "Percobaan '$NAME' dibuat di: $DIR"
echo "Jalankan:"
echo "  MUKENA_OUT=\"$DIR\" /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python \"$DIR/build_model.py\""
