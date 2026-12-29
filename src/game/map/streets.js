import * as THREE from "three";

const std = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...extra });

// Road markings, crosswalks, curbs and manholes.
export function addStreets(batch, lines, blocks) {
  const yellow = std(0xd9a520, { emissive: 0x3a2a05 });
  const white = std(0xd8d6cf, { emissive: 0x222220 });
  const curb = std(0x9a9ca3);
  const iron = std(0x1b1c20, { metalness: 0.6, roughness: 0.6 });
  const box = (w, h, d, mat, x, y, z) => batch.add(new THREE.BoxGeometry(w, h, d), mat, x, y, z);

  lines.forEach((line) => {
    for (let k = 0; k < lines.length - 1; k++) {
      const mid = (lines[k] + lines[k + 1]) / 2;
      const length = lines[k + 1] - lines[k] - 20;
      [-0.18, 0.18].forEach((o) => {
        box(length, 0.02, 0.14, yellow, mid, 0.02, line + o);
        box(0.14, 0.02, length, yellow, line + o, 0.02, mid);
      });
      [-3.9, 3.9].forEach((o) => {
        box(length, 0.02, 0.1, white, mid, 0.02, line + o);
        box(0.1, 0.02, length, white, line + o, 0.02, mid);
      });
      const hole = new THREE.CylinderGeometry(0.6, 0.6, 0.03, 14);
      batch.add(hole, iron, mid + 9, 0.02, line + 2.2);
      batch.add(hole, iron, line - 2.2, 0.02, mid - 11);
    }
    lines.forEach((cross) => {
      [-7.8, 7.8].forEach((o) => {
        for (let s = -4.8; s <= 4.8; s += 1.6) {
          box(2.6, 0.02, 0.7, white, cross + o, 0.025, line + s);
          box(0.7, 0.02, 2.6, white, line + s, 0.025, cross + o);
        }
      });
    });
  });

  blocks.forEach(({ x, z }) => {
    [-34, 34].forEach((o) => {
      box(68.4, 0.16, 0.4, curb, x, 0.08, z + o);
      box(0.4, 0.16, 68.4, curb, x + o, 0.08, z);
    });
  });
}