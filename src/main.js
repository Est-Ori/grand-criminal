
import { Game } from "./game/Game.js";

const root = document.querySelector("#game");

root.innerHTML = `
  <style>
    * { box-sizing: border-box; }
    #game-ui {
      position: fixed;
      inset: 0;
      color: white;
      font-family: Arial, sans-serif;
      pointer-events: none;
    }
    #hud {
      position: absolute;
      top: 18px;
      left: 18px;
      display: flex;
      flex-direction: column;
      gap: 9px;
      background: rgba(0,0,0,.65);
      padding: 15px;
      border-radius: 10px;
      min-width: 190px;
    }
    .hud-item { font-size: 14px; }
    #mission {
      display: none;
      position: absolute;
      top: 18px;
      right: 18px;
      background: rgba(0,0,0,.75);
      padding: 14px 18px;
      border-left: 4px solid #e9b53d;
      border-radius: 7px;
      max-width: 280px;
    }
    #mission.visible { display: block; }
    #notice {
      position: absolute;
      bottom: 85px;
      left: 50%;
      transform: translateX(-50%);
      background: rgba(0,0,0,.8);
      padding: 12px 20px;
      border-radius: 8px;
      display: none;
    }
    #controls {
      position: absolute;
      bottom: 18px;
      left: 18px;
      font-size: 12px;
      color: #ddd;
      text-shadow: 1px 1px 3px black;
    }
    #pause-button {
      position: absolute;
      top: 18px;
      right: 18px;
      pointer-events: auto;
      padding: 11px 18px;
      border: 0;
      border-radius: 7px;
      background: #d49b28;
      color: #111;
      font-weight: bold;
      cursor: pointer;
      z-index: 5;
    }
    #mission.visible { top: 75px; }
    .screen {
      position: absolute;
      inset: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-direction: column;
      background: rgba(0,0,0,.82);
      pointer-events: auto;
      z-index: 10;
      gap: 18px;
    }
    .screen h1 { font-size: 38px; }
    .screen p { color: #ccc; }
    .screen button {
      padding: 13px 30px;
      border: 0;
      border-radius: 7px;
      background: #d49b28;
      color: #111;
      font-size: 16px;
      font-weight: bold;
      cursor: pointer;
    }
    .hidden { display: none !important; }

    #game-ui { z-index: 2; }
    #minimap {
      position: absolute;
      right: 22px;
      bottom: 22px;
      width: 190px;
      height: 190px;
      border: 3px solid rgba(255,255,255,.85);
      border-radius: 50%;
      background: #263b2b;
      box-shadow: 0 3px 18px rgba(0,0,0,.7);
      pointer-events: none;
      z-index: 5;
    }

  </style>

  <div id="game-ui">
    <div id="hud">
      <div class="hud-item">❤️ Vida: <span id="health">100</span></div>
      <div class="hud-item">💰 Dinheiro: $<span id="money">0</span></div>
      <div class="hud-item">⭐ Procurado: <span id="wanted" style="color:#ffd447; letter-spacing:2px">☆☆☆☆☆</span></div>
      <div class="hud-item">🚗 Velocidade: <span id="speed">0</span> km/h</div>
      <div class="hud-item" id="vehicle"></div>
    </div>

    <div id="mission">
      <strong>MISSÃO ATIVA</strong>
      <div id="mission-text"></div>
    </div>

    <div id="notice"></div>
    <canvas id="minimap" width="380" height="380"></canvas>

    <div id="controls">
      WASD: movimentar | E: entrar/sair do veículo | V: câmera
    </div>

    <button id="pause-button" class="hidden">Ⅱ PAUSAR</button>

    <div id="start-screen" class="screen">
      <h1>GRAND CRIMINAL</h1>
      <p>Explore a cidade e comece sua jornada.</p>
      <button id="start-button">JOGAR</button>
    </div>

    <div id="pause-screen" class="screen hidden">
      <h1>JOGO PAUSADO</h1>
      <button id="resume-button">CONTINUAR</button>
    </div>
  </div>
`;

const canvas = document.createElement("canvas");
canvas.id = "game-canvas";
canvas.style.position = "fixed";
canvas.style.inset = "0";
canvas.style.width = "100%";
canvas.style.height = "100%";
canvas.style.display = "block";
canvas.style.zIndex = "0";

root.prepend(canvas);

const $ = (id) => document.getElementById(id);


function drawMinimap(map) {
  if (!map || !map.player) return;

  const canvas = $("minimap");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const center = 190;
  const scale = 0.85;
  const player = map.player;

  ctx.clearRect(0, 0, 380, 380);
  ctx.save();
  ctx.beginPath();
  ctx.arc(center, center, 184, 0, Math.PI * 2);
  ctx.clip();

  ctx.fillStyle = "#263b2b";
  ctx.fillRect(0, 0, 380, 380);

  function project(x, z) {
    return {
      x: center + (x - player.x) * scale,
      y: center + (z - player.z) * scale
    };
  }

  ctx.strokeStyle = "#718174";
  ctx.lineWidth = 14;

  for (const road of [-200, -120, -40, 40, 120, 200]) {
    const x = project(road, player.z).x;
    const y = project(player.x, road).y;

    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 380);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(380, y);
    ctx.stroke();
  }

  function dot(x, z, color, radius) {
    const pos = project(x, z);
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, radius, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }

  for (const v of map.vehicles || []) {
    dot(v.x, v.z, "#48a9ff", 5);
  }

  for (const ped of map.peds || []) {
    dot(ped.x, ped.z, "#ff5555", 5);
  }

  if (map.marker) {
    dot(map.marker.x, map.marker.z, "#ffd447", 8);
  }

  ctx.save();
  ctx.translate(center, center);
  ctx.rotate(-(player.a || 0));
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = "#111111";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -14);
  ctx.lineTo(-10, 11);
  ctx.lineTo(0, 6);
  ctx.lineTo(10, 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}


let currentState = {
  paused: true,
  mission: null,
  begun: false
};

const game = new Game(canvas, {
  onState(state) {
    currentState = state;
    drawMinimap(state.map);

    $("health").textContent = state.health ?? 0;
    $("money").textContent = state.money ?? 0;
    const wantedLevel = Math.max(0, Math.min(5, Number(state.wanted) || 0));
    $("wanted").textContent =
      "★".repeat(wantedLevel) + "☆".repeat(5 - wantedLevel);
    $("speed").textContent = state.speed ?? 0;

    $("vehicle").textContent = state.inVehicle
      ? `Veículo: ${state.vehicleName}`
      : "";

    // MISSÃO: aparece somente quando existe uma missão ativa.
    const mission = state.mission;
    const missionElement = $("mission");

    if (mission) {
      missionElement.classList.add("visible");

      let missionText = "";

      if (typeof mission === "string") {
        missionText = mission;
      } else if (typeof mission === "object") {
        missionText =
          mission.title ||
          mission.name ||
          mission.description ||
          mission.objective ||
          "Objetivo em andamento";
      }

      $("mission-text").textContent = missionText;
    } else {
      missionElement.classList.remove("visible");
      $("mission-text").textContent = "";
    }

    // PAUSE: atualiza o botão e a tela conforme o estado real.
    $("pause-button").textContent = state.paused
      ? "▶ CONTINUAR"
      : "Ⅱ PAUSAR";

    $("pause-screen").classList.toggle(
      "hidden",
      !state.paused || !hasStarted
    );

    if (state.notice) {
      $("notice").textContent = state.notice;
      $("notice").style.display = "block";
    } else {
      $("notice").style.display = "none";
    }

    if (state.cutscene) {
      $("notice").textContent =
        `${state.cutscene.who}: ${state.cutscene.text}`;
      $("notice").style.display = "block";
    }
  }
});

let hasStarted = false;

game.init();
game.start();

$("start-button").addEventListener("click", () => {
  hasStarted = true;
  $("start-screen").classList.add("hidden");

  game.begin();
  game.setPaused(false);

  $("pause-button").classList.remove("hidden");
});

function togglePause() {
  if (!hasStarted) return;

  const shouldPause = !currentState.paused;
  game.setPaused(shouldPause);
}

$("pause-button").addEventListener("click", togglePause);

$("resume-button").addEventListener("click", () => {
  game.setPaused(false);
});
