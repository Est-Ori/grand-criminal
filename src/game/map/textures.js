import * as THREE from "three";

function canvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")];
}

function texture(c, repeat = 1) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function speckle(ctx, size, count, strength) {
  for (let i = 0; i < count; i++) {
    const tone = Math.random() > 0.5 ? 255 : 0;
    ctx.fillStyle = `rgba(${tone},${tone},${tone},${Math.random() * strength})`;
    ctx.fillRect(Math.random() * size, Math.random() * size, 1.5, 1.5);
  }
}

export function groundTexture(base, repeat, tile = 0) {
  const [c, ctx] = canvas(256, 256);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);
  speckle(ctx, 256, 5200, 0.14);
  if (tile) {
    ctx.strokeStyle = "rgba(0,0,0,0.28)";
    ctx.lineWidth = 2;
    for (let p = 0; p <= 256; p += tile) {
      ctx.strokeRect(p, -2, 0.1, 260);
      ctx.strokeRect(-2, p, 260, 0.1);
    }
  }
  return texture(c, repeat);
}

// One tile = 6 windows wide (18 m) by 12 floors tall (36 m).
const STYLES = [
  { wall: "#8b4a38", glass: "#1c232e", w: 10, h: 14, brick: true },
  { wall: "#b7ad9c", glass: "#232b36", w: 12, h: 13 },
  { wall: "#3d5266", glass: "#1d3148", w: 19, h: 19 },
  { wall: "#6e7179", glass: "#161b24", w: 18, h: 11 },
  { wall: "#c2956a", glass: "#202833", w: 9, h: 15 },
];

export function facadeMaterials() {
  return STYLES.map((s) => {
    const [c, ctx] = canvas(128, 256);
    const [e, light] = canvas(128, 256);
    ctx.fillStyle = s.wall;
    ctx.fillRect(0, 0, 128, 256);
    light.fillStyle = "#000";
    light.fillRect(0, 0, 128, 256);
    speckle(ctx, 256, 1400, 0.12);
    if (s.brick) {
      ctx.fillStyle = "rgba(0,0,0,0.18)";
      for (let y = 0; y < 256; y += 5) ctx.fillRect(0, y, 128, 1);
    }
    const cellW = 128 / 6;
    const cellH = 256 / 12;
    for (let col = 0; col < 6; col++) {
      for (let row = 0; row < 12; row++) {
        const x = col * cellW + (cellW - s.w) / 2;
        const y = row * cellH + (cellH - s.h) / 2;
        const lit = Math.random() > 0.72;
        const color = lit ? (Math.random() > 0.4 ? "#ffd9a1" : "#e8f0ff") : s.glass;
        ctx.fillStyle = "rgba(0,0,0,0.35)";
        ctx.fillRect(x - 1, y - 1, s.w + 2, s.h + 3);
        ctx.fillStyle = color;
        ctx.fillRect(x, y, s.w, s.h);
        ctx.fillStyle = "rgba(0,0,0,0.4)";
        ctx.fillRect(x + s.w / 2, y, 1, s.h);
        if (lit) {
          light.fillStyle = color;
          light.fillRect(x, y, s.w, s.h);
        }
      }
    }
    return new THREE.MeshStandardMaterial({
      map: texture(c),
      emissive: 0xffffff,
      emissiveMap: texture(e),
      emissiveIntensity: 0.55,
      roughness: s.wall === "#3d5266" ? 0.35 : 0.85,
      metalness: s.wall === "#3d5266" ? 0.45 : 0.08,
    });
  });
}