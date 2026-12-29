import * as THREE from "three";
import { buildWorld } from "./world";
import { VEHICLES, createVehicleMesh } from "./vehicles";
import { createHuman, animateHuman, createGunHolder, armHuman } from "./human";
import { ViewModel } from "./viewmodel";
import { MissionManager } from "./missions";
import { WEAPONS, createWeaponMesh } from "./weapons";
import { Sfx } from "./sfx";

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const lerpAngle = (a, b, t) => {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
};

const CAR_COLORS = [0x9a2b2b, 0x2b4a8a, 0xd9d3c4, 0x2b2b33, 0x2f6b4a, 0xb8792b, 0x6b2b6b];

export class Game {
  constructor(canvas, { onState } = {}) {
    this.canvas = canvas;
    this.onState = onState || (() => {});
    this.keys = new Set();
    this.mouse = { left: false, right: false };
    this.paused = true;
    this.dead = false;
    this.begun = false;
    this.running = false;
    this.t = 0;
    this.hudTimer = 0;
    this.deadTimer = 0;
    this.wantedTimer = 0;
    this.peds = [];
    this.vehicles = [];
    this.tracers = [];
    this.cutscene = null;
    this.prompt = "";
    this.notice = "";
    this.noticeUntil = 0;
    this.sfx = new Sfx();
    this.player = {
      pos: new THREE.Vector3(40, 0, 44),
      vel: new THREE.Vector3(),
      vy: 0,
      onGround: true,
      health: 100,
      money: 0,
      wanted: 0,
      lastCrime: -100,
      weapon: 2,
      ammo: {},
      reloading: 0,
      fireCooldown: 0,
      vehicle: null,
      walkPhase: 0,
      damageTimer: 0,
    };
    WEAPONS.forEach((w) => {
      if (w.mag) this.player.ammo[w.id] = { mag: w.mag, reserve: w.reserve };
    });
    this.cam = { yaw: Math.PI, pitch: 0.08, firstPerson: false };
    this.onResize = () => this.resize();
    this.onKeyDown = (e) => this.handleKeyDown(e);
    this.onKeyUp = (e) => this.keys.delete(e.code);
    this.onMouseDown = (e) => {
      if (e.button === 0) this.mouse.left = true;
      if (e.button === 2) this.mouse.right = true;
    };
    this.onMouseUp = (e) => {
      if (e.button === 0) this.mouse.left = false;
      if (e.button === 2) this.mouse.right = false;
    };
    this.onMouseMove = (e) => {
      if (document.pointerLockElement === this.canvas || this.mouse.right) {
        this.look(e.movementX || 0, e.movementY || 0);
      }
    };
    this.onContext = (e) => e.preventDefault();
  }

  init() {
    const renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.26;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer = renderer;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x5a4455, 0.0026);
    this.scene = scene;
    this.camera = new THREE.PerspectiveCamera(62, 1, 0.1, 1200);
    scene.add(this.camera);
    this.viewModel = new ViewModel(this.camera);

    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(700, 32, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          top: { value: new THREE.Color(0x121a3a) },
          mid: { value: new THREE.Color(0x8f5a7a) },
          bottom: { value: new THREE.Color(0xf2a06a) },
        },
        vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `uniform vec3 top; uniform vec3 mid; uniform vec3 bottom; varying vec3 vP;
          void main(){ float h = clamp(normalize(vP).y, -1.0, 1.0);
            vec3 c = h > 0.06 ? mix(mid, top, pow(clamp((h - 0.06) / 0.94, 0.0, 1.0), 0.65)) : mix(bottom, mid, clamp((h + 0.25) / 0.31, 0.0, 1.0));
            gl_FragColor = vec4(c, 1.0); }`,
      })
    );
    scene.add(sky);

    const hemi = new THREE.HemisphereLight(0xa8bcff, 0x4a3d46, 2.4);
    scene.add(hemi);
    scene.add(new THREE.AmbientLight(0x93a4d4, 0.62));

    const sun = new THREE.DirectionalLight(0xffc79a, 3.2);
    sun.position.set(70, 110, 50);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -75;
    sun.shadow.camera.right = 75;
    sun.shadow.camera.top = 75;
    sun.shadow.camera.bottom = -75;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 340;
    sun.shadow.bias = -0.0007;
    scene.add(sun, sun.target);
    this.sun = sun;

    const fill = new THREE.DirectionalLight(0x6f7bff, 0.55);
    fill.position.set(-70, 50, -90);
    scene.add(fill);

    this.world = buildWorld(scene);

    this.player.mesh = createHuman({ shirt: 0x23262f, pants: 0x14161c, skin: 0xc98a63 });
    this.player.mesh.position.copy(this.player.pos);
    scene.add(this.player.mesh);

    this.weaponHolder = createGunHolder();
    this.player.mesh.add(this.weaponHolder);
    // The knife sits in the hand itself, so it follows the arm.
    this.knifeHolder = new THREE.Group();
    this.knifeHolder.position.set(0, -0.3, 0);
    this.knifeHolder.rotation.x = 1.25;
    this.knifeHolder.scale.setScalar(1.3);
    this.player.mesh.userData.elbowR.add(this.knifeHolder);
    this.player.weapon = -1;
    this.setWeapon(2);

    this.spawnParked();
    this.spawnTraffic(24);
    this.spawnPeds(22);

    this.missions = new MissionManager(this);

    this.resize();
    window.addEventListener("resize", this.onResize);
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("mousedown", this.onMouseDown);
    window.addEventListener("mouseup", this.onMouseUp);
    window.addEventListener("mousemove", this.onMouseMove);
    this.canvas.addEventListener("contextmenu", this.onContext);

    this.updateCamera(1);
    this.renderer.render(this.scene, this.camera);
    this.emitState();
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.clock = new THREE.Clock();
    const loop = () => {
      if (!this.running) return;
      this.raf = requestAnimationFrame(loop);
      const dt = Math.min(this.clock.getDelta(), 0.05);
      this.update(dt);
    };
    loop();
  }

  dispose() {
    this.running = false;
    if (this.raf) cancelAnimationFrame(this.raf);
    window.removeEventListener("resize", this.onResize);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("mousedown", this.onMouseDown);
    window.removeEventListener("mouseup", this.onMouseUp);
    window.removeEventListener("mousemove", this.onMouseMove);
    this.canvas.removeEventListener("contextmenu", this.onContext);
    this.renderer?.dispose();
  }

  resize() {
    if (!this.renderer) return;
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  look(dx, dy) {
    this.cam.yaw -= dx * 0.0024;
    this.cam.pitch = clamp(this.cam.pitch + dy * 0.002, -0.32, 0.9);
  }

  setPaused(v) {
    this.paused = v;
    this.emitState();
  }

  begin() {
    if (this.begun) return;
    this.begun = true;
    this.sfx.ensure();
    const p = this.player.pos;
    this.playCutscene(
      [
        { who: "Narrador", text: "A cidade não dorme. Ela só espera você baixar a guarda." },
        { who: "Você", text: "Mais um dia, mais uma dívida." },
        { who: "Narrador", text: "Os contratos brilham em dourado. Carros, motos e armas: pegue o que precisar." },
      ],
      {
        from: new THREE.Vector3(p.x + 9, 5.6, p.z + 9),
        to: new THREE.Vector3(p.x - 8, 3.6, p.z - 7),
        look: new THREE.Vector3(p.x, 1.4, p.z),
      }
    );
  }

  handleKeyDown(e) {
    if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Tab"].includes(e.code)) e.preventDefault();
    this.keys.add(e.code);
    if (e.code === "KeyE") this.toggleVehicle();
    if (e.code === "KeyV" && !e.repeat) this.toggleView();
    if (e.code === "KeyR") this.reload();
    if (e.code === "KeyQ") this.cycleWeapon();
    if (e.code === "Digit1") this.setWeapon(0);
    if (e.code === "Digit2") this.setWeapon(1);
    if (e.code === "Digit3") this.setWeapon(2);
    if (e.code === "Digit4") this.setWeapon(3);
    if (this.cutscene && (e.code === "Space" || e.code === "Enter")) this.cutscene.timer = 999;
  }

  // ---------- spawning ----------
  spawnVehicle(type, x, z, angle = 0, color = pick(CAR_COLORS)) {
    const kind = type === "car" ? "sedan" : type;
    const mesh = createVehicleMesh(kind, color);
    mesh.position.set(x, 0, z);
    mesh.rotation.y = angle;
    if (kind === "moto") mesh.rotation.order = "YXZ";
    this.scene.add(mesh);
    const v = {
      ...VEHICLES[kind],
      mesh,
      type: kind,
      pos: mesh.position,
      angle,
      speed: 0,
      wheels: mesh.userData.wheels || [],
      marked: false,
      locked: false,
      traffic: null,
    };
    this.vehicles.push(v);
    return v;
  }

  spawnParked() {
    // Parked at the curb, outside the traffic lanes.
    [
      ["sedan", 35, 62, Math.PI, 0x2b4a8a],
      ["suv", -35, -62, 0, 0xd9d3c4],
      ["moto", 45, 28, Math.PI, 0xd8542f],
      ["moto", -45, -24, 0, 0x2f6b4a],
      ["sport", 118, 35, Math.PI / 2, 0xd93b3b],
      ["pickup", -120, -35, -Math.PI / 2, 0x6b2b6b],
      ["taxi", 45, 14, 0],
      ["police", -35, 20, Math.PI],
      ["sport", 64, -35, Math.PI / 2, 0x22a7d9],
      ["van", -66, 45, -Math.PI / 2, 0xe8e8ea],
      ["bus", 18, -45, -Math.PI / 2, 0x2f6b4a],
      ["moto", -18, 35, Math.PI / 2, 0x8b5cf6],
      ["suv", 125, -64, 0, 0x2b2b33],
      ["pickup", -125, 66, Math.PI, 0xb8792b],
      ["sedan", 62, 125, Math.PI / 2, 0x9a2b2b],
      ["sport", -62, -125, -Math.PI / 2, 0xf2b705],
      ["van", 115, 92, Math.PI, 0x27466e],
      ["moto", -115, -92, 0, 0xd93b3b],
    ].forEach((args) => this.spawnVehicle(...args));
  }

  spawnTraffic(count) {
    const types = ["sedan", "sedan", "sedan", "taxi", "taxi", "sport", "suv", "suv", "pickup", "van", "bus", "police", "moto", "moto"];
    for (let i = 0; i < count; i++) {
      const horizontal = Math.random() > 0.5;
      // The outer avenues are beyond the drivable limit.
      const line = pick((horizontal ? this.world.roads.zs : this.world.roads.xs).slice(1, -1));
      const dir = Math.random() > 0.5 ? 1 : -1;
      const lane = horizontal ? line + dir * 2.4 : line - dir * 2.4;
      const start = -180 + Math.random() * 360;
      const angle = horizontal ? (dir > 0 ? Math.PI / 2 : -Math.PI / 2) : dir > 0 ? 0 : Math.PI;
      const car = this.spawnVehicle(pick(types), horizontal ? start : lane, horizontal ? lane : start, angle);
      car.traffic = { horizontal, dir, speed: 8 + Math.random() * 7 };
    }
  }

  spawnPeds(count) {
    for (let i = 0; i < count; i++) {
      const path = pick(this.world.pedPaths);
      const start = pick(path);
      const mesh = createHuman({});
      mesh.position.set(start.x, 0, start.z);
      mesh.rotation.y = Math.random() * Math.PI * 2;
      this.scene.add(mesh);
      this.peds.push({
        mesh,
        pos: mesh.position,
        path,
        wp: Math.floor(Math.random() * path.length),
        speed: 1.3 + Math.random() * 0.9,
        health: 60,
        dead: false,
        type: "civil",
        phase: Math.random() * 6,
        shootTimer: 0,
      });
    }
  }

  spawnEnemy(x, z, opts = {}) {
    const mesh = createHuman({ shirt: opts.shirt, isCop: !!opts.isCop });
    mesh.position.set(x, 0, z);
    this.scene.add(mesh);
    const ped = {
      mesh,
      pos: mesh.position,
      path: null,
      wp: 0,
      speed: 0,
      health: 100,
      dead: false,
      type: opts.type || "gang",
      phase: 0,
      shootTimer: 1.2 + Math.random(),
    };
    armHuman(mesh);
    this.peds.push(ped);
    return ped;
  }

  spawnCop() {
    const p = this.player.pos;
    const a = Math.random() * Math.PI * 2;
    const r = 36 + Math.random() * 18;
    const mesh = createHuman({ isCop: true, shirt: 0x1d2b4a, pants: 0x161d2e });
    mesh.position.set(p.x + Math.cos(a) * r, 0, p.z + Math.sin(a) * r);
    this.resolve(mesh.position, 0.6);
    armHuman(mesh);
    this.scene.add(mesh);
    this.peds.push({
      mesh,
      pos: mesh.position,
      path: null,
      wp: 0,
      speed: 5.4,
      health: 90,
      dead: false,
      type: "cop",
      phase: 0,
      shootTimer: 1 + Math.random(),
    });
  }

  // ---------- loop ----------
  update(dt) {
    this.t += dt;
    if (this.cutscene) this.updateCutscene(dt);
    else if (this.dead) {
      this.deadTimer -= dt;
      if (this.deadTimer <= 0) this.respawn();
    } else if (!this.paused) {
      this.handleActions(dt);
      if (this.player.vehicle) this.updateVehicle(dt);
      else this.updateOnFoot(dt);
      this.updateTraffic(dt);
      this.updatePeds(dt);
      this.updateWanted(dt);
      if (this.missions) this.missions.update(dt);
      this.player.damageTimer += dt;
      if (this.player.damageTimer > 8 && this.player.health < 100 && !this.dead) {
        this.player.health = Math.min(100, this.player.health + dt * 6);
      }
    }
    this.updateTracers(dt);
    this.syncView(dt);
    if (!this.cutscene && !this.dead) this.updateCamera(dt);
    this.updateHud(dt);
    this.renderer.render(this.scene, this.camera);
  }

  updateHud(dt) {
    this.hudTimer += dt;
    if (this.hudTimer > 0.1) {
      this.hudTimer = 0;
      this.emitState();
    }
  }

  emitState() {
    const p = this.player;
    const w = WEAPONS[p.weapon];
    const ammo = w.mag ? p.ammo[w.id] : null;
    const v = p.vehicle;
    this.onState({
      health: Math.max(0, Math.round(p.health)),
      money: p.money,
      wanted: p.wanted,
      map: this.getMapData(),
      weapon: w.name,
      melee: !!w.melee,
      ammo: ammo ? ammo.mag : null,
      reserve: ammo ? ammo.reserve : null,
      reloading: p.reloading > 0,
      inVehicle: !!v,
      firstPerson: this.cam.firstPerson,
      vehicleName: v ? v.name : "",
      speed: v ? Math.round(Math.abs(v.speed) * 3.6) : 0,
      mission: this.missions ? this.missions.hud() : null,
      prompt: this.prompt,
      dead: this.dead,
      paused: this.paused,
      notice: this.noticeUntil > this.t ? this.notice : "",
      cutscene: this.cutscene
        ? {
            who: this.cutscene.lines[this.cutscene.index]?.who || "",
            text: this.cutscene.lines[this.cutscene.index]?.text || "",
            index: this.cutscene.index + 1,
            total: this.cutscene.lines.length,
          }
        : null,
    });
  }

  getMapData() {
    const m = this.missions;
    const mp = m ? m.markerPos() : null;
    return {
      player: {
        x: this.player.pos.x,
        z: this.player.pos.z,
        a: this.player.vehicle ? this.player.vehicle.angle : this.player.mesh.rotation.y,
      },
      yaw: this.cam.yaw,
      peds: this.peds.filter((p) => !p.dead && p.type !== "civil").map((p) => ({ x: p.pos.x, z: p.pos.z, t: p.type })),
      vehicles: this.vehicles.map((v) => ({ x: v.pos.x, z: v.pos.z })),
      marker: mp ? { x: mp.x, z: mp.z } : null,
      wanted: this.player.wanted,
    };
  }

  // ---------- actions ----------
  handleActions(dt) {
    const p = this.player;
    p.fireCooldown = Math.max(0, p.fireCooldown - dt);
    if (p.reloading > 0) {
      p.reloading -= dt;
      if (p.reloading <= 0) {
        const w = WEAPONS[p.weapon];
        const a = p.ammo[w.id];
        if (a) {
          const take = Math.min(w.mag - a.mag, a.reserve);
          a.mag += take;
          a.reserve -= take;
        }
      }
    }
    if (this.mouse.left && !p.vehicle && p.fireCooldown <= 0 && p.reloading <= 0) {
      this.attack();
    }
  }

  attack() {
    const p = this.player;
    const w = WEAPONS[p.weapon];
    if (w.melee) {
      this.viewModel.punch();
      this.melee(w);
      p.fireCooldown = w.rate;
      return;
    }
    const a = p.ammo[w.id];
    if (!a || a.mag <= 0) {
      this.reload();
      p.fireCooldown = 0.4;
      return;
    }
    a.mag -= 1;
    this.fireGun(w);
  }

  melee(w) {
    const p = this.player;
    const fx = Math.sin(p.mesh.rotation.y);
    const fz = Math.cos(p.mesh.rotation.y);
    this.sfx.punch();
    for (const ped of this.peds) {
      if (ped.dead) continue;
      const dx = ped.pos.x - p.pos.x;
      const dz = ped.pos.z - p.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > w.range) continue;
      if ((dx / (dist || 1)) * fx + (dz / (dist || 1)) * fz < 0.35) continue;
      this.damagePed(ped, w.damage);
      break;
    }
  }

  fireGun(w) {
    const p = this.player;
    // Shots follow the camera ray, so they land where the crosshair is.
    const origin = this.camera.position.clone();
    const chest = new THREE.Vector3(p.pos.x, p.pos.y + 1.35, p.pos.z);
    const dir = new THREE.Vector3();
    this.camera.getWorldDirection(dir);
    if (w.spread) {
      dir.x += (Math.random() - 0.5) * w.spread;
      dir.y += (Math.random() - 0.5) * w.spread * 0.6;
      dir.z += (Math.random() - 0.5) * w.spread;
      dir.normalize();
    }
    const start = Math.max(0, chest.clone().sub(origin).dot(dir));
    let best = null;
    let bestD = start + w.range;
    for (const ped of this.peds) {
      if (ped.dead) continue;
      const cx = ped.pos.x - origin.x;
      const cy = ped.pos.y + 1.05 - origin.y;
      const cz = ped.pos.z - origin.z;
      const along = cx * dir.x + cy * dir.y + cz * dir.z;
      if (along < start || along > bestD) continue;
      const px = cx - dir.x * along;
      const py = cy - dir.y * along;
      const pz = cz - dir.z * along;
      if (px * px + py * py + pz * pz < 0.85 * 0.85) {
        best = ped;
        bestD = along;
      }
    }
    const end = origin.clone().add(dir.clone().multiplyScalar(bestD));
    const muzzle = this.cam.firstPerson ? origin.clone().add(new THREE.Vector3(0, -0.12, 0)) : chest;
    this.spawnTracer(muzzle.addScaledVector(dir, 1), end);
    this.viewModel.punch();
    if (best) this.damagePed(best, w.damage);
    this.sfx.shot();
    this.cam.pitch = clamp(this.cam.pitch + 0.012, -0.32, 0.9);
  }

  reload() {
    const p = this.player;
    const w = WEAPONS[p.weapon];
    if (!w.mag || p.reloading > 0) return;
    const a = p.ammo[w.id];
    if (!a || a.mag >= w.mag || a.reserve <= 0) return;
    p.reloading = 1.15;
  }

  setWeapon(i) {
    const p = this.player;
    if (i === p.weapon) return;
    p.weapon = i;
    p.reloading = 0;
    while (this.weaponHolder.children.length) this.weaponHolder.remove(this.weaponHolder.children[0]);
    const w = WEAPONS[i];
    this.knifeHolder.clear();
    if (w.id === "knife") this.knifeHolder.add(createWeaponMesh(w.id));
    else if (!w.melee) this.weaponHolder.add(createWeaponMesh(w.id));
    p.mesh.userData.knife = w.id === "knife";
    p.mesh.userData.aiming = !w.melee;
    animateHuman(p.mesh, p.walkPhase, 0);
    this.viewModel.setWeapon(w);
    this.emitState();
  }

  cycleWeapon() {
    this.setWeapon((this.player.weapon + 1) % WEAPONS.length);
  }

  damagePed(ped, dmg) {
    if (ped.dead) return;
    ped.health -= dmg;
    this.sfx.hit();
    if (ped.health <= 0) {
      ped.dead = true;
      ped.deadTimer = 0;
      ped.mesh.rotation.z = Math.PI / 2;
      ped.mesh.position.y = 0.32;
      this.addWanted(ped.type === "cop" ? 2 : 1);
      if (ped.type === "cop") this.notify("Testemunhas chamaram a polícia");
    } else {
      ped.mesh.rotation.z = 0.14;
      setTimeout(() => {
        if (!ped.dead) ped.mesh.rotation.z = 0;
      }, 130);
    }
  }

  spawnTracer(from, to) {
    const geo = new THREE.BufferGeometry().setFromPoints([from, to]);
    const mat = new THREE.LineBasicMaterial({ color: 0xfff0b0, transparent: true, opacity: 0.95 });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this.tracers.push({ line, life: 0.07 });
  }

  updateTracers(dt) {
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i];
      t.life -= dt;
      t.line.material.opacity = Math.max(0, t.life / 0.07);
      if (t.life <= 0) {
        this.scene.remove(t.line);
        t.line.geometry.dispose();
        t.line.material.dispose();
        this.tracers.splice(i, 1);
      }
    }
  }

  enemyShoot(ped) {
    const from = new THREE.Vector3(ped.pos.x, 1.25, ped.pos.z);
    const to = new THREE.Vector3(this.player.pos.x, this.player.pos.y + 1.05, this.player.pos.z);
    const hit = Math.random() < (ped.type === "cop" ? 0.55 : 0.48);
    if (!hit) {
      to.x += (Math.random() - 0.5) * 7;
      to.z += (Math.random() - 0.5) * 7;
    }
    this.spawnTracer(from, to);
    this.sfx.shot();
    if (hit) this.hurt(ped.type === "cop" ? 6 : 5);
  }

  hurt(dmg) {
    const p = this.player;
    if (this.dead || this.cutscene) return;
    p.health -= dmg;
    p.damageTimer = 0;
    this.sfx.hurt();
    if (p.health <= 0) this.die();
  }

  die() {
    const p = this.player;
    p.health = 0;
    p.wanted = 0;
    if (p.vehicle) this.exitVehicle();
    p.mesh.visible = true;
    this.dead = true;
    this.deadTimer = 3.4;
    this.mouse.left = false;
    this.emitState();
  }

  respawn() {
    const p = this.player;
    p.health = 100;
    p.money = Math.max(0, p.money - 150);
    p.wanted = 0;
    p.vy = 0;
    p.pos.set(40, 0, 44);
    p.mesh.position.copy(p.pos);
    p.mesh.visible = true;
    this.cam.yaw = Math.PI;
    this.cam.pitch = 0.08;
    this.peds = this.peds.filter((ped) => {
      if (ped.type === "cop") {
        this.scene.remove(ped.mesh);
        return false;
      }
      return true;
    });
    this.dead = false;
    this.deadTimer = 0;
    this.notify("Você acordou no hospital · -$150");
    this.emitState();
  }

  addWanted(n) {
    const p = this.player;
    p.wanted = Math.min(5, p.wanted + n);
    p.lastCrime = this.t;
  }

  addMoney(v) {
    this.player.money += v;
  }

  notify(text) {
    this.notice = text;
    this.noticeUntil = this.t + 3.4;
    this.emitState();
  }

  // ---------- movement ----------
  resolve(pos, r) {
    let hit = false;
    const cols = this.world.colliders;
    for (let i = 0; i < cols.length; i++) {
      const c = cols[i];
      const dx = pos.x - c.x;
      const dz = pos.z - c.z;
      const ox = Math.abs(dx) - (c.hw + r);
      const oz = Math.abs(dz) - (c.hd + r);
      if (ox < 0 && oz < 0) {
        hit = true;
        if (ox > oz) pos.x = c.x + Math.sign(dx || 1) * (c.hw + r);
        else pos.z = c.z + Math.sign(dz || 1) * (c.hd + r);
      }
    }
    const lim = 198;
    if (Math.abs(pos.x) > lim) {
      pos.x = Math.sign(pos.x) * lim;
      hit = true;
    }
    if (Math.abs(pos.z) > lim) {
      pos.z = Math.sign(pos.z) * lim;
      hit = true;
    }
    return hit;
  }

  updateOnFoot(dt) {
    const p = this.player;
    const cam = this.cam;
    let ix = 0;
    let iz = 0;
    if (this.keys.has("KeyW") || this.keys.has("ArrowUp")) iz += 1;
    if (this.keys.has("KeyS")) iz -= 1;
    if (this.keys.has("KeyA")) ix -= 1;
    if (this.keys.has("KeyD")) ix += 1;
    if (this.keys.has("ArrowLeft")) cam.yaw += dt * 2.2;
    if (this.keys.has("ArrowRight")) cam.yaw -= dt * 2.2;

    const fwdX = -Math.sin(cam.yaw);
    const fwdZ = -Math.cos(cam.yaw);
    const rgtX = Math.cos(cam.yaw);
    const rgtZ = -Math.sin(cam.yaw);
    let dx = fwdX * iz + rgtX * ix;
    let dz = fwdZ * iz + rgtZ * ix;
    const len = Math.hypot(dx, dz);
    if (len > 0) {
      dx /= len;
      dz /= len;
    }
    const sprint = this.keys.has("ShiftLeft") || this.keys.has("ShiftRight");
    const target = len > 0 ? (sprint ? 9.6 : 5.4) : 0;
    const k = Math.min(1, (len > 0 ? 26 : 16) * dt);
    p.vel.x += (dx * target - p.vel.x) * k;
    p.vel.z += (dz * target - p.vel.z) * k;

    if (this.keys.has("Space") && p.onGround) {
      p.vy = 7.4;
      p.onGround = false;
    }
    p.vy -= 22 * dt;
    p.pos.y += p.vy * dt;
    if (p.pos.y <= 0) {
      p.pos.y = 0;
      p.vy = 0;
      p.onGround = true;
    }

    p.pos.x += p.vel.x * dt;
    this.resolve(p.pos, 0.45);
    p.pos.z += p.vel.z * dt;
    this.resolve(p.pos, 0.45);

    const speed = Math.hypot(p.vel.x, p.vel.z);
    const aiming = this.cam.firstPerson || (this.mouse.left && !WEAPONS[p.weapon].melee);
    if (aiming) {
      p.mesh.rotation.y = cam.yaw + Math.PI;
    } else if (speed > 0.5) {
      p.mesh.rotation.y = lerpAngle(p.mesh.rotation.y, Math.atan2(p.vel.x, p.vel.z), 1 - Math.exp(-14 * dt));
    }
    p.walkPhase += speed * dt * 1.7;
    animateHuman(p.mesh, p.walkPhase, Math.min(1, speed / 5));
    p.mesh.position.set(p.pos.x, p.pos.y, p.pos.z);

    let near = null;
    let bestD = 4.2;
    for (const v of this.vehicles) {
      if (v.locked) continue;
      const d = Math.hypot(v.pos.x - p.pos.x, v.pos.z - p.pos.z);
      if (d < bestD) {
        bestD = d;
        near = v;
      }
    }
    this.prompt = near ? `E · Entrar: ${near.name}` : "";
  }

  updateVehicle(dt) {
    const p = this.player;
    const v = p.vehicle;
    const throttle = (this.keys.has("KeyW") || this.keys.has("ArrowUp") ? 1 : 0) - (this.keys.has("KeyS") ? 1 : 0);
    const steer = (this.keys.has("KeyA") ? 1 : 0) - (this.keys.has("KeyD") ? 1 : 0);
    const handbrake = this.keys.has("Space");

    v.speed += throttle * v.accel * dt;
    if (!throttle || handbrake) v.speed *= Math.exp(-(handbrake ? 4 : 1.3) * dt);
    v.speed = clamp(v.speed, -9, v.max);

    const grip = clamp(Math.abs(v.speed) / 9, 0, 1);
    v.angle += steer * v.turn * dt * grip * Math.sign(v.speed || 1);

    const fx = Math.sin(v.angle);
    const fz = Math.cos(v.angle);
    v.pos.x += fx * v.speed * dt;
    v.pos.z += fz * v.speed * dt;
    if (this.resolve(v.pos, v.radius)) v.speed *= -0.3;

    v.mesh.rotation.y = v.angle;
    if (v.type === "moto") {
      v.mesh.rotation.z = THREE.MathUtils.damp(v.mesh.rotation.z, -steer * 0.36 * grip, 6, dt);
    }
    v.wheels.forEach((w) => {
      w.rotation.x -= v.speed * dt * 2.2;
    });

    p.pos.set(v.pos.x, 0, v.pos.z);
    p.vy = 0;

    for (const ped of this.peds) {
      if (ped.dead) continue;
      if (Math.hypot(ped.pos.x - v.pos.x, ped.pos.z - v.pos.z) < 2.2 && Math.abs(v.speed) > 6) {
        this.damagePed(ped, 300);
      }
    }

    this.prompt = "E · Sair do veículo";
  }

  updateTraffic(dt) {
    for (const v of this.vehicles) {
      if (!v.traffic || v === this.player.vehicle) continue;
      const fx = Math.sin(v.angle);
      const fz = Math.cos(v.angle);
      v.pos.x += fx * v.traffic.speed * dt;
      v.pos.z += fz * v.traffic.speed * dt;
      if (v.pos.x > 196 || v.pos.x < -196 || v.pos.z > 196 || v.pos.z < -196) {
        if (v.traffic.horizontal) v.pos.x = -v.traffic.dir * 194;
        else v.pos.z = -v.traffic.dir * 194;
      }
      v.wheels.forEach((w) => {
        w.rotation.x -= v.traffic.speed * dt * 2;
      });
    }
  }

  updatePeds(dt) {
    const p = this.player;
    for (let i = this.peds.length - 1; i >= 0; i--) {
      const ped = this.peds[i];
      if (ped.dead) {
        ped.deadTimer += dt;
        if (ped.deadTimer > 24) {
          this.scene.remove(ped.mesh);
          this.peds.splice(i, 1);
        }
        continue;
      }
      ped.phase += dt * 7;

      if (ped.type === "civil") {
        const distP = Math.hypot(ped.pos.x - p.pos.x, ped.pos.z - p.pos.z);
        if (p.wanted > 0 && distP < 15) {
          const dx = ped.pos.x - p.pos.x;
          const dz = ped.pos.z - p.pos.z;
          const d = Math.hypot(dx, dz) || 1;
          ped.pos.x += (dx / d) * 5.6 * dt;
          ped.pos.z += (dz / d) * 5.6 * dt;
          ped.mesh.rotation.y = lerpAngle(ped.mesh.rotation.y, Math.atan2(dx, dz), 1 - Math.exp(-8 * dt));
          animateHuman(ped.mesh, ped.phase * 1.6, 1);
          continue;
        }
        const wp = ped.path[ped.wp];
        const dx = wp.x - ped.pos.x;
        const dz = wp.z - ped.pos.z;
        const d = Math.hypot(dx, dz);
        if (d < 1.4) ped.wp = (ped.wp + 1) % ped.path.length;
        else {
          ped.pos.x += (dx / d) * ped.speed * dt;
          ped.pos.z += (dz / d) * ped.speed * dt;
          ped.mesh.rotation.y = lerpAngle(ped.mesh.rotation.y, Math.atan2(dx, dz), 1 - Math.exp(-5 * dt));
        }
        animateHuman(ped.mesh, ped.phase, 1);
        continue;
      }

      const dx = p.pos.x - ped.pos.x;
      const dz = p.pos.z - ped.pos.z;
      const dist = Math.hypot(dx, dz) || 1;
      ped.mesh.rotation.y = lerpAngle(ped.mesh.rotation.y, Math.atan2(dx, dz), 1 - Math.exp(-9 * dt));

      if (ped.type === "cop" && dist > 9) {
        ped.pos.x += (dx / dist) * ped.speed * dt;
        ped.pos.z += (dz / dist) * ped.speed * dt;
        animateHuman(ped.mesh, ped.phase * 1.4, 1);
      } else {
        animateHuman(ped.mesh, ped.phase, 0);
      }

      if (dist < (ped.type === "cop" ? 36 : 30)) {
        ped.shootTimer -= dt;
        if (ped.shootTimer <= 0) {
          ped.shootTimer = ped.type === "cop" ? 1.6 : 1.9;
          this.enemyShoot(ped);
        }
      }
    }
  }

  updateWanted(dt) {
    const p = this.player;
    if (p.wanted > 0 && this.t - p.lastCrime > 10) {
      this.wantedTimer += dt;
      if (this.wantedTimer > 8) {
        this.wantedTimer = 0;
        p.wanted -= 1;
      }
    } else {
      this.wantedTimer = 0;
    }
    const want = Math.min(5, p.wanted);
    let cops = this.peds.filter((x) => x.type === "cop" && !x.dead).length;
    while (cops < want) {
      this.spawnCop();
      cops++;
    }
    if (p.wanted === 0 && this.peds.some((x) => x.type === "cop")) {
      this.peds = this.peds.filter((x) => {
        if (x.type !== "cop") return true;
        this.scene.remove(x.mesh);
        return false;
      });
    }
  }

  // ---------- vehicles ----------
  toggleVehicle() {
    const p = this.player;
    if (this.cutscene || this.dead) return;
    if (p.vehicle) {
      this.exitVehicle();
      return;
    }
    let near = null;
    let bestD = 4.2;
    for (const v of this.vehicles) {
      if (v.locked) continue;
      const d = Math.hypot(v.pos.x - p.pos.x, v.pos.z - p.pos.z);
      if (d < bestD) {
        bestD = d;
        near = v;
      }
    }
    if (near) this.enterVehicle(near);
  }

  enterVehicle(v) {
    const p = this.player;
    p.vehicle = v;
    v.traffic = null;
    p.mesh.visible = false;
    p.vel.set(0, 0, 0);
    p.pos.set(v.pos.x, 0, v.pos.z);
    this.cam.yaw = v.angle + Math.PI;
    if (v.mesh.userData.rider) v.mesh.userData.rider.visible = true;
    this.notify(`Você entrou: ${v.name}`);
  }

  exitVehicle() {
    const p = this.player;
    const v = p.vehicle;
    if (!v) return;
    v.speed = 0;
    const side = new THREE.Vector3(Math.cos(v.angle), 0, -Math.sin(v.angle)).multiplyScalar(2.6);
    const pos = v.pos.clone().add(side);
    this.resolve(pos, 0.5);
    p.pos.set(pos.x, 0, pos.z);
    p.mesh.position.copy(p.pos);
    p.mesh.visible = true;
    p.vehicle = null;
    this.cam.yaw = v.angle + Math.PI;
    if (v.mesh.userData.rider) v.mesh.userData.rider.visible = false;
  }

  // ---------- camera ----------
  toggleView() {
    if (this.cutscene || this.dead || this.paused) return;
    this.cam.firstPerson = !this.cam.firstPerson;
    this.cam.pitch = clamp(this.cam.pitch, -0.32, 0.9);
    this.notify(this.cam.firstPerson ? "Câmera em primeira pessoa" : "Câmera em terceira pessoa");
  }

  syncView(dt) {
    const p = this.player;
    const inside = this.cam.firstPerson && !this.cutscene && !this.dead;
    p.mesh.visible = !p.vehicle && !inside;
    this.viewModel.group.visible = inside && !p.vehicle;
    this.viewModel.update(dt);
    const rider = p.vehicle?.mesh.userData.rider;
    if (rider) rider.visible = !inside;
  }

  updateFirstPerson(focus) {
    const v = this.player.vehicle;
    const [height, forward] = v ? v.eye : [1.72, 0];
    const eye = new THREE.Vector3(
      focus.x + (v ? Math.sin(v.angle) * forward : 0),
      focus.y + height,
      focus.z + (v ? Math.cos(v.angle) * forward : 0)
    );
    const horiz = Math.cos(this.cam.pitch);
    this.camera.position.copy(eye);
    this.camera.lookAt(
      eye.x - Math.sin(this.cam.yaw) * horiz,
      eye.y - Math.sin(this.cam.pitch),
      eye.z - Math.cos(this.cam.yaw) * horiz
    );
  }

  updateCamera(dt) {
    const p = this.player;
    const v = p.vehicle;
    const focus = v ? v.pos : p.pos;

    if (v && Math.abs(v.speed) > 2.5) {
      this.cam.yaw = lerpAngle(this.cam.yaw, v.angle + Math.PI, 1 - Math.exp(-2.6 * dt));
    }

    if (this.cam.firstPerson) this.updateFirstPerson(focus);
    else this.updateThirdPerson(dt, focus);

    this.sun.position.set(focus.x - 60, 130, focus.z - 90);
    this.sun.target.position.set(focus.x, 0, focus.z);
    this.sun.target.updateMatrixWorld();
  }

  updateThirdPerson(dt, focus) {
    const v = this.player.vehicle;
    // Over-the-shoulder on foot, so the character does not cover the crosshair.
    let anchor = focus;
    if (!v) {
      const side = new THREE.Vector3(Math.cos(this.cam.yaw), 0, -Math.sin(this.cam.yaw));
      const shoulder = focus.clone().addScaledVector(side, 0.8);
      if (!this.pointBlocked(shoulder.clone().setY(focus.y + 1.35))) anchor = shoulder;
    }

    const [dist, height] = v ? v.chase || [9.6, 4.3] : [5.8, 2.2];
    const horiz = Math.cos(this.cam.pitch) * dist;
    const desired = new THREE.Vector3(
      anchor.x + Math.sin(this.cam.yaw) * horiz,
      anchor.y + height + Math.sin(this.cam.pitch) * dist,
      anchor.z + Math.cos(this.cam.yaw) * horiz
    );

    const safe = this.safeCamera(anchor, desired);
    this.camera.position.lerp(safe, 1 - Math.exp(-14 * dt));
    this.camera.lookAt(anchor.x, anchor.y + (v ? 1.5 : 1.9), anchor.z);
  }

  safeCamera(focus, desired) {
    const eye = new THREE.Vector3(focus.x, focus.y + 1.35, focus.z);
    const dir = desired.clone().sub(eye);
    for (let i = 1; i <= 6; i++) {
      const p = eye.clone().addScaledVector(dir, i / 6);
      if (this.pointBlocked(p)) {
        return eye.clone().addScaledVector(dir, Math.max(0.25, (i - 1) / 6));
      }
    }
    return desired;
  }

  pointBlocked(p) {
    if (p.y < 0.7) return true;
    for (const c of this.world.colliders) {
      if (Math.abs(p.x - c.x) < c.hw && Math.abs(p.z - c.z) < c.hd && p.y < c.h) return true;
    }
    return false;
  }

  // ---------- cutscene ----------
  playCutscene(lines, shot, onDone) {
    this.cutscene = { lines, index: 0, timer: 0, lineTime: 3.6, shot, onDone };
    this.keys.clear();
    this.mouse.left = false;
    this.prompt = "";
    this.emitState();
  }

  updateCutscene(dt) {
    const c = this.cutscene;
    if (!c) return;
    c.timer += dt;
    if (c.timer >= c.lineTime) {
      c.timer = 0;
      c.index += 1;
      if (c.index >= c.lines.length) {
        this.cutscene = null;
        this.camera.position.copy(c.shot.to);
        c.onDone?.();
        this.emitState();
        return;
      }
      this.emitState();
    }
    const t = Math.min(1, (c.index + c.timer / c.lineTime) / c.lines.length);
    const pos = c.shot.from.clone().lerp(c.shot.to, t);
    this.camera.position.copy(pos);
    this.camera.lookAt(c.shot.look);
  }
}