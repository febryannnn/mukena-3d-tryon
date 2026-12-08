"use client";

import { useEffect } from "react";

// Skrip gerak kit (menu, hover, formulir, momen scroll) dimuat setelah React selesai, supaya tidak bentrok.
// Karena skrip ini hanya berjalan sekali per muat halaman, tautan antarhalaman memakai <a> biasa.
export default function Kit() {
  useEffect(() => {
    for (const src of ["/assets/system.js", "/assets/motion/motion.js", "/assets/layout/layout.js"]) {
      if (document.querySelector(`script[src="${src}"]`)) continue;
      const s = document.createElement("script");
      s.type = "module";
      s.src = src;
      document.body.appendChild(s);
    }
  }, []);
  return null;
}
