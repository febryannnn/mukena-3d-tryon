// Post-processing butik: ambient occlusion (GTAO) untuk bayangan kontak, bloom halus pada lampu dan jendela,
// lalu vinyet dan grain film tipis. Bila komputer pengguna lambat, efeknya dimatikan satu per satu secara otomatis.
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { GTAOPass } from "three/examples/jsm/postprocessing/GTAOPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";

export const POST = {
  msaaSamples: 4,
  // resolutionScale: AO dihitung di ukuran layar × nilai ini (0.5 = setengah), jauh lebih ringan
  ao: { radius: 0.55, thickness: 1.4, distanceExponent: 1.2, distanceFallOff: 1, scale: 1.25, samples: 8, intensity: 0.85, resolutionScale: 0.5 },
  bloom: { strength: 0.12, radius: 0.45, threshold: 1.05 },
  grade: { vignette: 0.2, grain: 0.014 },
  // rata-rata waktu per frame (ms) di atas batas ini selama WINDOW frame berturut-turut: turunkan kualitas
  slowMs: 26,
  window: 90,
};

const GRADE = {
  uniforms: { tDiffuse: { value: null as THREE.Texture | null }, time: { value: 0 }, vignette: { value: POST.grade.vignette }, grain: { value: POST.grade.grain }, res: { value: new THREE.Vector2(1, 1) } },
  vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform float time, vignette, grain; uniform vec2 res; varying vec2 vUv;
    float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      vec2 d = (vUv - 0.5) * vec2(res.x / res.y, 1.0);
      float v = smoothstep(0.95, 0.25, length(d));
      c.rgb *= mix(1.0 - vignette, 1.0, v);
      c.rgb += (hash(floor(vUv * res) + fract(time) * 91.7) - 0.5) * grain;
      gl_FragColor = c;
    }`,
};

export type Post = ReturnType<typeof createPost>;

export function createPost(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: POST.msaaSamples });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));

  const ao = new GTAOPass(scene, camera, 1, 1);
  ao.output = GTAOPass.OUTPUT.Default;
  ao.blendIntensity = POST.ao.intensity;
  ao.updateGtaoMaterial({ radius: POST.ao.radius, thickness: POST.ao.thickness, distanceExponent: POST.ao.distanceExponent, distanceFallOff: POST.ao.distanceFallOff, scale: POST.ao.scale, samples: POST.ao.samples });
  composer.addPass(ao);

  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), POST.bloom.strength, POST.bloom.radius, POST.bloom.threshold);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const grade = new ShaderPass(GRADE);
  composer.addPass(grade);

  // pemantau kecepatan: level 2 = semua efek, 1 = tanpa AO, 0 = tanpa post-processing (render biasa)
  // ?fx=off mematikan semua efek, ?fx=noao mematikan AO saja, ?fx=force menahan semua efek tetap menyala (untuk membandingkan atau menguji)
  const fx = typeof location === "undefined" ? "" : new URLSearchParams(location.search).get("fx");
  let level = fx === "off" ? 0 : fx === "noao" ? 1 : 2;
  let acc = 0;
  let n = 0;
  let armed = false;      // pemantauan baru mulai setelah butik siap, supaya kompilasi shader awal tidak dihitung
  const apply = () => {
    ao.enabled = level >= 2;
    bloom.enabled = level >= 1;
  };

  apply();

  return {
    get level() {
      return level;
    },
    setSize(w: number, h: number, pixelRatio: number) {
      composer.setPixelRatio(pixelRatio);
      composer.setSize(w, h);
      // setelah composer.setSize (yang memberi semua pass ukuran penuh), AO diperkecil
      const s = pixelRatio * POST.ao.resolutionScale;
      ao.setSize(Math.max(1, Math.round(w * s)), Math.max(1, Math.round(h * s)));
      grade.uniforms.res.value.set(w * pixelRatio, h * pixelRatio);
    },
    arm() {
      armed = true;
      acc = 0;
      n = 0;
    },
    /** Render satu frame; dt dalam detik. */
    render(dt: number) {
      if (level === 0) return renderer.render(scene, camera);
      grade.uniforms.time.value += dt;
      composer.render(dt);
      if (!armed || fx === "force") return;
      acc += dt * 1000;
      if (++n >= POST.window) {
        if (acc / n > POST.slowMs && level > 0) {
          level--;
          apply();
        }
        acc = 0;
        n = 0;
      }
    },
    dispose() {
      composer.dispose();
      target.dispose();
      ao.dispose();
      bloom.dispose();
    },
  };
}
