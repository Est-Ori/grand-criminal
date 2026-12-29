import * as THREE from "three";
import { facadeMaterials } from "./textures";

const std = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...extra });

function wall(width, height) {
  const g = new THREE.PlaneGeometry(width, height);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (width / 18), uv.getY(i) * (height / 36));
  return g;
}

export function createBuilder(batch, colliders) {
  const facades = facadeMaterials();
  const roof = std(0x34363d);
  const trim = std(0xb9b2a4);
  const shop = std(0x141a22, { emissive: 0xffcf8a, emissiveIntensity: 0.28, roughness: 0.2 });
  const awnings = [0x8a2f36, 0x1f5c4a, 0x27466e, 0xb8792b].map((c) => std(c));
  const metal = std(0x8a8f98, { metalness: 0.6, roughness: 0.5 });
  const tank = std(0x6b4a33);

  const box = (w, h, d, mat, x, y, z, shadow) =>
    batch.add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, 0, shadow);

  const block = (x, z, w, d, base, h, mat) => {
    const y = base + h / 2;
    batch.add(wall(w, h), mat, x, y, z + d / 2, 0, true);
    batch.add(wall(w, h), mat, x, y, z - d / 2, Math.PI, true);
    batch.add(wall(d, h), mat, x + w / 2, y, z, Math.PI / 2, true);
    batch.add(wall(d, h), mat, x - w / 2, y, z, -Math.PI / 2, true);
    box(w + 0.5, 0.6, d + 0.5, trim, x, base + h, z);
    box(w - 0.6, 0.1, d - 0.6, roof, x, base + h + 0.34, z);
  };

  return function addBuilding(x, z, w, d, h, style = Math.floor(Math.random() * facades.length)) {
    const mat = facades[style];
    const tall = h > 34;
    const lower = tall ? h * 0.68 : h;
    block(x, z, w, d, 0, lower, mat);
    if (tall) block(x, z, w * 0.7, d * 0.7, lower, h - lower, mat);

    // shop front and awning at street level
    box(w + 0.16, 3.2, d + 0.16, shop, x, 1.6, z);
    box(w + 0.4, 0.45, d + 0.4, trim, x, 3.4, z);
    const awning = awnings[Math.floor(Math.random() * awnings.length)];
    const side = Math.random() > 0.5 ? 1 : -1;
    box(w * 0.6, 0.18, 1.1, awning, x, 3, z + side * (d / 2 + 0.55));

    // rooftop equipment
    const roofW = tall ? w * 0.7 : w;
    box(2.6, 1.4, 2, metal, x - roofW * 0.22, h + 1, z + 2, true);
    box(1.4, 0.9, 1.4, metal, x + roofW * 0.2, h + 0.8, z - 3);
    if (!tall && Math.random() > 0.5) {
      batch.add(new THREE.CylinderGeometry(1.6, 1.6, 2.6, 12), tank, x + 2, h + 2.6, z + 1, 0, true);
      box(2.4, 1.2, 2.4, metal, x + 2, h + 0.8, z + 1);
    } else if (tall) {
      box(0.2, 7, 0.2, metal, x, h + 3.8, z);
    }

    colliders.push({ x, z, hw: w / 2 + 0.25, hd: d / 2 + 0.25, h });
  };
}