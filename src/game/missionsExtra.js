import * as THREE from "three";

function treasure(color = 0xffd34e) {
  const group = new THREE.Group();

  const gem = new THREE.Mesh(
    new THREE.OctahedronGeometry(1.1),
    new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.8,
      metalness: 0.5,
      roughness: 0.25
    })
  );

  gem.position.y = 1.5;
  group.add(gem);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(1.5, 0.08, 8, 32),
    new THREE.MeshBasicMaterial({ color })
  );

  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.2;
  group.add(ring);

  return group;
}

export const EXTRA_MISSIONS = [

  // MISSÃO 1: REI DAS RUAS
  {
    id: "street_race",
    title: "Rei das Ruas",
    contact: [34, 0, 34],
    objective: "Entre no carro para começar a corrida",
    reward: 1500,

    brief: [
      {
        who: "Rafa",
        text: "Tem uma corrida acontecendo pela cidade. Quer provar que é o melhor motorista?"
      },
      {
        who: "Você",
        text: "Prepare a pista. Eu vou ganhar."
      }
    ],

    start(g, ctx, m) {
      ctx.car = g.spawnVehicle(
        "car", 34, 43, Math.PI, 0x2678ff
      );

      ctx.checkpoints = [
        new THREE.Vector3(80, 0, 34),
        new THREE.Vector3(80, 0, -80),
        new THREE.Vector3(-34, 0, -120),
        new THREE.Vector3(-80, 0, 34)
      ];

      ctx.index = 0;
      m.setObjective("Entre no carro marcado");
      m.setMarker(ctx.car.pos);
    },

    update(g, dt, ctx, m) {
      if (!ctx.car) return;

      if (g.player.vehicle !== ctx.car) {
        m.setObjective("Entre no carro marcado");
        return;
      }

      const checkpoint = ctx.checkpoints[ctx.index];

      if (!checkpoint) {
        m.complete();
        return;
      }

      m.setObjective(
        `Passe pelo checkpoint ${ctx.index + 1}/${ctx.checkpoints.length}`
      );

      m.setMarker(checkpoint);

      if (ctx.car.pos.distanceTo(checkpoint) < 13) {
        ctx.index++;

        if (ctx.index >= ctx.checkpoints.length) {
          m.complete();
        }
      }
    }
  },

  // MISSÃO 2: ESTACIONAMENTO PERFEITO
  {
    id: "perfect_parking",
    title: "Estacionamento Perfeito",
    contact: [-34, 0, 34],
    objective: "Entre no veículo marcado",
    reward: 800,

    brief: [
      {
        who: "Marta",
        text: "Preciso que você leve um veículo até o estacionamento do centro."
      },
      {
        who: "Você",
        text: "Só dirigir e estacionar?"
      },
      {
        who: "Marta",
        text: "Exatamente. Mas faça direito!"
      }
    ],

    start(g, ctx, m) {
      ctx.car = g.spawnVehicle(
        "car", -34, 43, Math.PI, 0x36bd80
      );

      ctx.destination = new THREE.Vector3(80, 0, -80);

      m.setMarker(ctx.car.pos);
      m.setObjective("Entre no veículo marcado");
    },

    update(g, dt, ctx, m) {
      if (!ctx.car) return;

      if (g.player.vehicle !== ctx.car) {
        m.setObjective("Entre no veículo marcado");
        m.setMarker(ctx.car.pos);
        return;
      }

      m.setObjective("Estacione na vaga marcada");

      m.setMarker(ctx.destination);

      const distance = ctx.car.pos.distanceTo(ctx.destination);
      const speed = Math.abs(ctx.car.speed || 0);

      if (distance < 7 && speed < 1.2) {
        m.complete();
      }
    }
  },

  // MISSÃO 3: CAÇADOR DE TESOUROS
  {
    id: "treasure_hunt",
    title: "Caçador de Tesouros",
    contact: [34, 0, -34],
    objective: "Encontre os 3 objetos escondidos",
    reward: 2000,

    brief: [
      {
        who: "Rafa",
        text: "Encontrei três objetos valiosos espalhados pela cidade."
      },
      {
        who: "Você",
        text: "E onde estão?"
      },
      {
        who: "Rafa",
        text: "Essa é a parte divertida. Procure!"
      }
    ],

    start(g, ctx, m) {
      ctx.items = [
        new THREE.Vector3(-80, 0, -34),
        new THREE.Vector3(80, 0, 80),
        new THREE.Vector3(-120, 0, 120)
      ];

      ctx.objects = [];
      ctx.collected = 0;

      for (const pos of ctx.items) {
        const object = treasure();

        object.position.copy(pos);
        g.scene.add(object);

        ctx.objects.push(object);
      }

      m.setMarker(ctx.items[0]);
      m.setObjective("Encontre os objetos escondidos (0/3)");
    },

    update(g, dt, ctx, m) {
      for (let i = ctx.items.length - 1; i >= 0; i--) {
        const pos = ctx.items[i];

        if (g.player.pos.distanceTo(pos) < 4) {
          g.scene.remove(ctx.objects[i]);

          ctx.items.splice(i, 1);
          ctx.objects.splice(i, 1);

          ctx.collected++;

          g.notify("Objeto encontrado!");

          if (ctx.collected >= 3) {
            m.complete();
            return;
          }

          m.setObjective(
            `Encontre os objetos escondidos (${ctx.collected}/3)`
          );

          m.setMarker(ctx.items[0]);
        }
      }

      for (const object of ctx.objects) {
        object.rotation.y += dt * 1.5;
        object.position.y = 0.5 + Math.sin(g.t * 3) * 0.25;
      }
    }
  }
];
