import * as THREE from "three";

// Waterfront barrier, the bay around the island and the far skyline.
export function addSurroundings(group, batch) {
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(1400, 1400),
    new THREE.MeshStandardMaterial({ color: 0x1d3a52, roughness: 0.18, metalness: 0.7 })
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = -0.6;
  group.add(water);

  const stone = new THREE.MeshStandardMaterial({ color: 0x7d7a74, roughness: 0.95 });
  const far = new THREE.MeshStandardMaterial({
    color: 0x343a52,
    emissive: 0x3a2c3c,
    roughness: 1,
  });
  [-207, 207].forEach((o) => {
    batch.add(new THREE.BoxGeometry(415, 1.6, 1.2), stone, 0, 0.2, o);
    batch.add(new THREE.BoxGeometry(1.2, 1.6, 415), stone, o, 0.2, 0);
  });

  for (let i = 0; i < 90; i++) {
    const a = (i / 90) * Math.PI * 2;
    const r = 360 + Math.random() * 120;
    const h = 20 + Math.random() * 90;
    const w = 14 + Math.random() * 22;
    batch.add(new THREE.BoxGeometry(w, h, w), far, Math.cos(a) * r, h / 2 - 1, Math.sin(a) * r);
  }
}