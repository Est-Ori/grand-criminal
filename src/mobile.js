import { Game } from "./game/Game.js";

const root = document.querySelector("#game");

root.innerHTML = `
<style>
  * {
    box-sizing: border-box;
    -webkit-user-select: none;
    user-select: none;
    -webkit-tap-highlight-color: transparent;
  }

  #game-ui {
    position: fixed;
    inset: 0;
    z-index: 2;
    color: white;
    font-family: Arial, sans-serif;
    pointer-events: none;
    touch-action: none;
  }

  #hud {
    position: absolute;
    top: max(12px, env(safe-area-inset-top));
    left: 12px;
    padding: 10px 13px;
    background: rgba(0,0,0,.65);
    border-radius: 9px;
    font-size: 12px;
    line-height: 1.7;
    z-index: 3;
  }

  #mission {
    display: none;
    position: absolute;
    top: max(12px, env(safe-area-inset-top));
    right: 12px;
    max-width: 145px;
    padding: 9px;
    background: rgba(0,0,0,.72);
    border-left: 3px solid #e9b53d;
    border-radius: 7px;
    font-size: 11px;
    z-index: 3;
  }

  #mission.visible { display: block; }

  #notice {
    position: absolute;
    top: 88px;
    left: 50%;
    transform: translateX(-50%);
    width: max-content;
    max-width: 85%;
    padding: 9px 13px;
    border-radius: 8px;
    background: rgba(0,0,0,.78);
    font-size: 12px;
    text-align: center;
    display: none;
    z-index: 4;
  }

  #look-area {
    position: absolute;
    left: 35%;
    top: 17%;
    width: 65%;
    height: 52%;
    z-index: 1;
    pointer-events: auto;
    touch-action: none;
  }

  #look-hint {
    position: absolute;
    right: 12px;
    bottom: 8px;
    color: rgba(255,255,255,.38);
    font-size: 10px;
    pointer-events: none;
  }

  #joystick {
    position: absolute;
    left: max(20px, env(safe-area-inset-left));
    bottom: max(22px, env(safe-area-inset-bottom));
    width: 138px;
    height: 138px;
    border-radius: 50%;
    background: rgba(255,255,255,.13);
    border: 2px solid rgba(255,255,255,.35);
    z-index: 8;
    pointer-events: auto;
    touch-action: none;
  }

  #stick-knob {
    position: absolute;
    left: 50%;
    top: 50%;
    width: 60px;
    height: 60px;
    border-radius: 50%;
    background: rgba(255,255,255,.48);
    border: 2px solid rgba(255,255,255,.75);
    transform: translate(-50%, -50%);
    pointer-events: none;
  }

  #actions {
    position: absolute;
    right: max(16px, env(safe-area-inset-right));
    bottom: max(22px, env(safe-area-inset-bottom));
    display: grid;
    grid-template-columns: repeat(2, 76px);
    gap: 9px;
    z-index: 8;
    pointer-events: none;
  }

  #actions button, #pause-button {
    border: 1px solid rgba(255,255,255,.35);
    border-radius: 13px;
    background: rgba(14,18,28,.78);
    color: white;
    font-size: 11px;
    font-weight: bold;
    touch-action: none;
    pointer-events: auto;
    min-height: 64px;
    padding: 7px 4px;
  }

  #actions button:active, #pause-button:active {
    background: rgba(212,155,40,.9);
    color: #111;
  }

  #pause-button {
    position: absolute;
    top: max(12px, env(safe-area-inset-top));
    right: 12px;
    min-height: 40px;
    padding: 8px 13px;
    z-index: 8;
  }

  .screen {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-direction: column;
    gap: 15px;
    background: rgba(0,0,0,.88);
    pointer-events: auto;
    z-index: 20;
    text-align: center;
    padding: 24px;
  }

  .screen h1 {
    font-size: clamp(28px, 8vw, 42px);
    color: #e9b53d;
  }

  .screen p {
    color: #ddd;
    font-size: 14px;
  }

  .screen button {
    border: 0;
    border-radius: 9px;
    padding: 15px 32px;
    background: #d49b28;
    color: #111;
    font-size: 16px;
    font-weight: bold;
  }

  .hidden { display: none !important; }
</style>

<div id="game-ui">
  <div id="hud">
    ❤️ Vida: <span id="health">100</span><br>
    💰 Dinheiro: $<span id="money">0</span><br>
    ⭐ <span id="wanted">☆☆☆☆☆</span><br>
    🚗 <span id="speed">0</span> km/h
  </div>

  <div id="mission">
    <strong>MISSÃO</strong>
    <div id="mission-text"></div>
  </div>

  <div id="notice"></div>

  <div id="look-area">
    <span id="look-hint">ARRASTE PARA GIRAR A CÂMERA</span>
  </div>

  <div id="joystick">
    <div id="stick-knob"></div>
  </div>

  <div id="actions">
    <button id="interact">ENTRAR</button>
    <button id="jump">PULAR</button>
    <button id="sprint">CORRER</button>
    <button id="camera">CÂMERA</button>
  </div>

  <button id="pause-button">Ⅱ PAUSAR</button>

  <div id="start-screen" class="screen">
    <h1>GRAND CRIMINAL</h1>
    <p>VERSÃO MOBILE</p>
    <p>Use o joystick para andar e arraste o lado direito para olhar.</p>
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
Object.assign(canvas.style, {
  position: "fixed",
  inset: "0",
  width: "100%",
  height: "100%",
  display: "block",
  zIndex: "0",
  touchAction: "none"
});
root.prepend(canvas);

const $ = (id) => document.getElementById(id);

let hasStarted = false;
let currentState = { paused: true };

const game = new Game(canvas, {
  onState(state) {
    currentState = state;

    $("health").textContent = state.health ?? 0;
    $("money").textContent = state.money ?? 0;
    $("speed").textContent = state.speed ?? 0;

    const stars = Math.max(0, Math.min(5, Number(state.wanted) || 0));
    $("wanted").textContent =
      "★".repeat(stars) + "☆".repeat(5 - stars);

    $("interact").textContent = state.inVehicle ? "SAIR" : "ENTRAR";
    $("jump").textContent = state.inVehicle ? "FREIO" : "PULAR";

    const mission = state.mission;
    const title = mission?.title || "";
    const missionElement = $("mission");

    missionElement.classList.toggle(
      "visible",
      !!title && title !== "Cidade livre"
    );

    $("mission-text").textContent =
      mission?.objective || title;

    $("pause-button").textContent =
      state.paused ? "▶ CONTINUAR" : "Ⅱ PAUSAR";

    $("pause-screen").classList.toggle(
      "hidden",
      !state.paused || !hasStarted
    );

    const message = state.cutscene
      ? `${state.cutscene.who}: ${state.cutscene.text}`
      : state.notice || "";

    $("notice").textContent = message;
    $("notice").style.display = message ? "block" : "none";
  }
});

game.init();
game.start();

$("start-button").addEventListener("click", () => {
  hasStarted = true;
  $("start-screen").classList.add("hidden");
  game.begin();
  game.setPaused(false);
});

$("pause-button").addEventListener("click", () => {
  if (hasStarted) game.setPaused(!currentState.paused);
});

$("resume-button").addEventListener("click", () => {
  game.setPaused(false);
});

$("interact").addEventListener("click", () => {
  game.toggleVehicle();
});

$("camera").addEventListener("click", () => {
  game.toggleView();
});

// Botões que precisam ficar pressionados.
function bindHold(id, key) {
  const button = $(id);

  button.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    game.keys.add(key);
  });

  const release = () => game.keys.delete(key);

  button.addEventListener("pointerup", release);
  button.addEventListener("pointercancel", release);
  button.addEventListener("lostpointercapture", release);
}

bindHold("jump", "Space");
bindHold("sprint", "ShiftLeft");

// Joystick virtual: WASD.
const stick = $("joystick");
const knob = $("stick-knob");
let stickPointer = null;

function setKey(key, pressed) {
  if (pressed) game.keys.add(key);
  else game.keys.delete(key);
}

function moveStick(event) {
  const rect = stick.getBoundingClientRect();
  let x = (event.clientX - rect.left - rect.width / 2) / 48;
  let y = (event.clientY - rect.top - rect.height / 2) / 48;

  const length = Math.hypot(x, y);
  if (length > 1) {
    x /= length;
    y /= length;
  }

  knob.style.transform =
    `translate(calc(-50% + ${x * 42}px), calc(-50% + ${y * 42}px))`;

  setKey("KeyW", y < -0.25);
  setKey("KeyS", y > 0.25);
  setKey("KeyA", x < -0.25);
  setKey("KeyD", x > 0.25);
}

function releaseStick() {
  stickPointer = null;
  ["KeyW", "KeyA", "KeyS", "KeyD"].forEach((key) => setKey(key, false));
  knob.style.transform = "translate(-50%, -50%)";
}

stick.addEventListener("pointerdown", (event) => {
  event.preventDefault();
  stickPointer = event.pointerId;
  stick.setPointerCapture(event.pointerId);
  moveStick(event);
});

stick.addEventListener("pointermove", (event) => {
  if (event.pointerId === stickPointer) moveStick(event);
});

stick.addEventListener("pointerup", releaseStick);
stick.addEventListener("pointercancel", releaseStick);

// Arrastar no lado direito gira a câmera.
const lookArea = $("look-area");
let lookPointer = null;
let lastX = 0;
let lastY = 0;

lookArea.addEventListener("pointerdown", (event) => {
  event.preventDefault();
  lookPointer = event.pointerId;
  lastX = event.clientX;
  lastY = event.clientY;
  lookArea.setPointerCapture(event.pointerId);
});

lookArea.addEventListener("pointermove", (event) => {
  if (event.pointerId !== lookPointer) return;

  const dx = event.clientX - lastX;
  const dy = event.clientY - lastY;

  game.look(dx, dy);

  lastX = event.clientX;
  lastY = event.clientY;
});

function releaseLook() {
  lookPointer = null;
}

lookArea.addEventListener("pointerup", releaseLook);
lookArea.addEventListener("pointercancel", releaseLook);

// Evita deixar comandos presos ao trocar de aplicativo.
window.addEventListener("blur", () => {
  releaseStick();
  releaseLook();
  game.keys.delete("Space");
  game.keys.delete("ShiftLeft");
});

window.addEventListener("pagehide", () => game.dispose());
