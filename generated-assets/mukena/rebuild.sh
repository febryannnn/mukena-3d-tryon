#!/bin/bash
# Bangun ulang + sheet pratinjau. Pakai: rebuild.sh <nama_sheet>
cd "$(dirname "$0")/../.."
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python-exit-code 1 --python scripts/build_model.py -- generated-assets/mukena/review 2>&1 | grep -E "SKALA|TRIANGLES|DONE|Error|Traceback|File \"" 
python3 - "$1" <<'PY'
import sys
from PIL import Image
d="generated-assets/mukena/review/"
ims=[Image.open(f"{d}preview_{n}.png") for n in ["depan","serong","belakang","samping"]]
w=sum(i.width for i in ims);h=ims[0].height
o=Image.new("RGB",(w,h),"white");x=0
for i in ims:o.paste(i,(x,0));x+=i.width
o.resize((int(w*0.55),int(h*0.55))).save(f"{d}{sys.argv[1]}.png")
PY
