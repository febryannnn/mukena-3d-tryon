import * as THREE from "three";

// Mannequin + mukena placeholder dari primitif. Diganti .glb final di minggu 2.
export function createPlaceholderModel(): THREE.Group {
  const group = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: 0xd9b99b, roughness: 0.6 });
  const cloth = new THREE.MeshStandardMaterial({
    color: 0xe8dff5,
    roughness: 0.85,
    side: THREE.DoubleSide,
  });

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 32, 32), skin);
  head.position.y = 1.62;
  head.scale.set(0.9, 1.1, 0.95);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.1, 16), skin);
  neck.position.y = 1.47;

  const stand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.02, 1.4, 12),
    new THREE.MeshStandardMaterial({ color: 0x444444, metalness: 0.6, roughness: 0.4 }),
  );
  stand.position.y = 0.7;

  // Mukena: telekung (kepala-bahu) + rok lebar, dibuat dengan LatheGeometry.
  const profile = [
    new THREE.Vector2(0.0, 1.76),
    new THREE.Vector2(0.14, 1.72),
    new THREE.Vector2(0.2, 1.55),
    new THREE.Vector2(0.3, 1.38),
    new THREE.Vector2(0.34, 1.0),
    new THREE.Vector2(0.45, 0.5),
    new THREE.Vector2(0.55, 0.02),
  ];
  const mukena = new THREE.Mesh(new THREE.LatheGeometry(profile, 64), cloth);
  mukena.name = "mukena";

  group.add(stand, neck, head, mukena);
  group.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return group;
}
