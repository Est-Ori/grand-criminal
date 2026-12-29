import * as THREE from "three";
import { EXTRA_MISSIONS } from "./missionsExtra";

function beacon(color = 0xffc247, radius = 2.4) {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(radius * 0.72, radius, 36),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, side: THREE.DoubleSide })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.1;

  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.8, radius * 0.8, 26, 24, 1, true),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.09, side: THREE.DoubleSide, depthWrite: false })
  );
  beam.position.y = 13;

  const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.72, 1.6, 4), new THREE.MeshBasicMaterial({ color }));
  arrow.rotation.x = Math.PI;
  arrow.position.y = 4.4;

  g.add(ring, beam, arrow);
  g.userData.arrow = arrow;
  return g;
}

const MISSIONS = [
    ...EXTRA_MISSIONS,
  {
    id: "delivery",
    title: "Encomenda Quente",
    contact: [34, 0, 34],
    objective: "Pegue o carro marcado",
    reward: 600,
    brief: [
      { who: "Rafa", text: "Tem um carro parado na avenida que precisa desaparecer do centro hoje." },
      { who: "Você", text: "E o que eu ganho com isso?" },
      { who: "Rafa", text: "Seiscentos na entrega. Sem batidas, sem perguntas." },
    ],
    start(g, ctx, m) {
      const car = g.spawnVehicle("car", 40, 62, Math.PI, 0xd93b3b);
      car.marked = true;
      car.name = "Carro de entrega";
      ctx.car = car;
      ctx.dest = new THREE.Vector3(40, 0, -170);
      m.setMarker(car.pos);
    },
    update(g, dt, ctx, m) {
      if (!ctx.car) return;
      if (!ctx.entered && g.player.vehicle === ctx.car) {
        ctx.entered = true;
        m.setObjective("Leve o carro até o galpão marcado");
        m.setMarker(ctx.dest);
      }
      if (ctx.entered && g.player.vehicle === ctx.car && ctx.car.pos.distanceTo(ctx.dest) < 10) {
        m.complete();
      }
    },
  },
  {
    id: "silence",
    title: "Silêncio",
    contact: [-34, 0, 34],
    objective: "Elimine o alvo marcado",
    reward: 900,
    brief: [
      { who: "Marta", text: "O homem de vermelho na esquina do mercado sabe demais sobre a gente." },
      { who: "Você", text: "Quer que eu converse com ele?" },
      { who: "Marta", text: "Não. Leve a faca. E não deixe ele falar." },
    ],
    start(g, ctx, m) {
      ctx.target = g.spawnEnemy(80, 34, { type: "target", shirt: 0x8a1f2f });
      m.setMarker(new THREE.Vector3(80, 0, 34));
    },
    update(g, dt, ctx, m) {
      if (ctx.target && ctx.target.dead) m.complete();
    },
  },
  {
    id: "heat",
    title: "Calor",
    contact: [34, 0, -34],
    objective: "Sobreviva 45s com a polícia atrás",
    reward: 1200,
    brief: [
      { who: "Rafa", text: "A polícia já está te procurando. Eu preciso saber se você aguenta pressão." },
      { who: "Você", text: "Você está me usando de isca?" },
      { who: "Rafa", text: "Estou te pagando. Quarenta e cinco segundos. Corre." },
    ],
    start(g, ctx, m) {
      ctx.timer = 0;
      ctx.lastLabel = "";
      g.addWanted(3);
    },
    update(g, dt, ctx, m) {
      ctx.timer += dt;
      const left = Math.max(0, Math.ceil(45 - ctx.timer));
      if (String(left) !== ctx.lastLabel) {
        ctx.lastLabel = String(left);
        m.setObjective(`Sobreviva ${left}s com a polícia atrás`);
      }
      if (g.player.wanted < 2) g.addWanted(1);
      if (ctx.timer >= 45) m.complete();
    },
  },
  {
    id: "cleanup",
    title: "Limpeza",
    contact: [-34, 0, -34],
    objective: "Elimine a gangue (0/5)",
    reward: 1800,
    brief: [
      { who: "Marta", text: "Cinco deles tomaram o parque do sul. O bairro inteiro está com medo." },
      { who: "Você", text: "Cinco? Você está me subestimando." },
      { who: "Marta", text: "Estou te pagando bem. Traga o parque de volta." },
    ],
    start(g, ctx, m) {
      ctx.enemies = [];
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        ctx.enemies.push(
          g.spawnEnemy(80 + Math.cos(a) * 11, 80 + Math.sin(a) * 11, { type: "gang", shirt: 0x3b2f4a })
        );
      }
      ctx.lastLabel = "";
      m.setMarker(new THREE.Vector3(80, 0, 80));
    },
    update(g, dt, ctx, m) {
      const dead = ctx.enemies.filter((e) => e.dead).length;
      if (String(dead) !== ctx.lastLabel) {
        ctx.lastLabel = String(dead);
        m.setObjective(`Elimine a gangue (${dead}/5)`);
      }
      if (dead === 5) m.complete();
    },
  },
];

export class MissionManager {
  constructor(game) {
    this.game = game;
    this.progress = 0;
    this.active = null;
    this.ctx = {};
    this.objective = "Vá até o contrato marcado em dourado";
    this.marker = null;
    this.contact = beacon(0x6ee7ff, 2.2);
    this.contactPos = new THREE.Vector3(...MISSIONS[0].contact);
    this.contact.position.copy(this.contactPos);
    game.scene.add(this.contact);
  }

  hud() {
    const def = this.active || MISSIONS[this.progress] || null;
    return {
      title: def ? def.title : "Cidade livre",
      objective: this.objective,
      index: Math.min(this.progress + 1, MISSIONS.length),
      total: MISSIONS.length,
      done: this.progress >= MISSIONS.length,
    };
  }

  setObjective(text) {
    this.objective = text;
  }

  setMarker(pos) {
    this.clearMarker();
    this.marker = beacon(0xffc247, 2.6);
    this.marker.position.copy(pos);
    this.game.scene.add(this.marker);
  }

  clearMarker() {
    if (this.marker) {
      this.game.scene.remove(this.marker);
      this.marker = null;
    }
  }

  markerPos() {
    if (this.marker) return this.marker.position;
    if (this.contact.visible) return this.contactPos;
    return null;
  }

  start() {
    if (this.active || this.game.cutscene) return;
    const def = MISSIONS[this.progress];
    if (!def) return;
    this.contact.visible = false;
    const p = this.game.player.pos;
    const shot = {
      from: new THREE.Vector3(p.x + 7.5, 4.6, p.z + 7.5),
      to: new THREE.Vector3(p.x - 6, 3.4, p.z - 5),
      look: new THREE.Vector3(p.x, 1.5, p.z),
    };
    this.game.playCutscene(def.brief, shot, () => {
      this.active = def;
      this.ctx = {};
      def.start(this.game, this.ctx, this);
      this.setObjective(def.objective);
      this.game.notify(def.title);
    });
  }

  complete() {
    const def = this.active;
    if (!def) return;
    this.active = null;
    this.clearMarker();
    this.game.addMoney(def.reward);
    this.game.notify(`Contrato concluído · +$${def.reward}`);
    this.game.sfx?.chime();
    this.progress += 1;
    if (this.progress < MISSIONS.length) {
      this.contactPos.set(...MISSIONS[this.progress].contact);
      this.contact.position.copy(this.contactPos);
      this.contact.visible = true;
      this.setObjective("Vá até o próximo contrato marcado");
    } else {
      this.setObjective("Todos os contratos concluídos. A cidade é sua.");
    }
  }

  update(dt) {
    const g = this.game;
    this.contact.rotation.y += dt * 0.5;
    if (this.contact.userData.arrow) {
      this.contact.userData.arrow.position.y = 4.4 + Math.sin(g.t * 2) * 0.35;
    }
    if (this.marker && this.marker.userData.arrow) {
      this.marker.rotation.y += dt * 0.8;
      this.marker.userData.arrow.position.y = 4.4 + Math.sin(g.t * 2.4) * 0.35;
    }
    if (this.contact.visible && !this.active && !g.cutscene) {
      const d = Math.hypot(g.player.pos.x - this.contactPos.x, g.player.pos.z - this.contactPos.z);
      if (d < 4.5) this.start();
    }
    if (this.active) this.active.update(g, dt, this.ctx, this);
  }
}