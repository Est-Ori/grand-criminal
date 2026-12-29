import * as THREE from "three";

const std = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...extra });
const glow = (color, intensity) => std(color, { emissive: color, emissiveIntensity: intensity });

export function createProps(batch) {
  const trunk = std(0x4a3526);
  const leaves = [std(0x3f6b3a), std(0x55763a), std(0x2f5a44)];
  const pole = std(0x23262d, { metalness: 0.4 });
  const bulb = glow(0xfff0c8, 3);
  const red = glow(0xff3b30, 2);
  const green = glow(0x34d058, 2);
  const wood = std(0x7a5233);
  const hydrantMat = std(0xc0392b);
  const bin = std(0x2f4a3f);

  const box = (w, h, d, mat, x, y, z, rot) => batch.add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, rot);
  const cyl = (rt, rb, h, mat, x, y, z, shadow) =>
    batch.add(new THREE.CylinderGeometry(rt, rb, h, 8), mat, x, y, z, 0, shadow);

  return {
    tree(x, z, size = 1) {
      const leaf = leaves[Math.floor(Math.random() * leaves.length)];
      cyl(0.16 * size, 0.26 * size, 3 * size, trunk, x, 1.5 * size, z, true);
      [
        [0, 4, 0, 1.6],
        [0.8, 3.5, 0.4, 1.1],
        [-0.7, 3.6, -0.5, 1.15],
      ].forEach(([ox, y, oz, r]) => {
        const crown = new THREE.SphereGeometry(r * size, 8, 6);
        batch.add(crown, leaf, x + ox * size, y * size, z + oz * size, 0, true);
      });
    },
    lamp(x, z) {
      cyl(0.11, 0.14, 6.4, pole, x, 3.2, z);
      box(1.1, 0.1, 0.12, pole, x - 0.45, 6.4, z);
      box(0.9, 0.22, 0.5, bulb, x - 0.9, 6.3, z);
    },
    trafficLight(x, z) {
      cyl(0.09, 0.11, 4.6, pole, x, 2.3, z);
      box(0.4, 1.1, 0.4, pole, x, 5, z);
      const light = Math.random() > 0.5 ? red : green;
      const y = light === red ? 5.3 : 4.7;
      box(0.46, 0.22, 0.22, light, x, y, z);
      box(0.22, 0.22, 0.46, light, x, y, z);
    },
    bench(x, z, rot) {
      box(2, 0.12, 0.6, wood, x, 0.55, z, rot);
      box(rot ? 0.1 : 2, 0.55, rot ? 2 : 0.1, wood, x - (rot ? 0.28 : 0), 0.95, z - (rot ? 0 : 0.28));
      box(rot ? 0.5 : 1.7, 0.5, rot ? 1.7 : 0.5, pole, x, 0.25, z);
    },
    hydrant(x, z) {
      cyl(0.18, 0.22, 0.75, hydrantMat, x, 0.38, z);
      box(0.6, 0.16, 0.16, hydrantMat, x, 0.5, z);
    },
    bin(x, z) {
      cyl(0.34, 0.28, 1, bin, x, 0.5, z);
    },
  };
}