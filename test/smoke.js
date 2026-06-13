/* Headless smoke test: stubs DOM + canvas, loads the game scripts,
   then simulates full AI-vs-AI matches for every character while
   forcing skills and supers, to catch runtime errors. */
const fs = require("fs");
const path = require("path");
const vm = require("vm");

// ---- canvas 2d context stub (auto-stubs any method) ----
function gradientStub() { return { addColorStop() {} }; }
function makeCtx() {
  const base = {
    createLinearGradient: gradientStub,
    createRadialGradient: gradientStub,
    measureText: () => ({ width: 10 }),
    save() {}, restore() {}, beginPath() {}, closePath() {},
    fill() {}, stroke() {}, clip() {},
    fillRect() {}, strokeRect() {}, clearRect() {},
    fillText() {}, strokeText() {},
    moveTo() {}, lineTo() {}, arc() {}, arcTo() {}, ellipse() {}, rect() {},
    translate() {}, scale() {}, rotate() {}, setTransform() {}, transform() {},
    setLineDash() {}, drawImage() {}, quadraticCurveTo() {}, bezierCurveTo() {},
  };
  return new Proxy(base, {
    get(t, p) { if (p in t) return t[p]; return () => {}; },
    set() { return true; },
  });
}

function makeEl() {
  const el = {
    width: 960, height: 540,
    classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    style: {},
    getContext: () => makeCtx(),
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 960, height: 540 }),
    addEventListener() {}, removeEventListener() {},
    setAttribute() {}, getAttribute: () => "", appendChild() {},
    focus() {},
  };
  return el;
}

const listeners = {};
const windowStub = {
  innerWidth: 1280, innerHeight: 720,
  devicePixelRatio: 1,
  AudioContext: undefined, webkitAudioContext: undefined, // disables audio cleanly
  matchMedia: () => ({ matches: false, addListener() {}, addEventListener() {} }),
  requestAnimationFrame: () => 0, // disable auto-loop; we drive manually
  cancelAnimationFrame() {},
  addEventListener(type, fn) { (listeners[type] = listeners[type] || []).push(fn); },
  removeEventListener() {},
  performance: { now: () => Date.now() },
  setInterval: () => 0, clearInterval() {}, setTimeout: () => 0, clearTimeout() {},
};

const documentStub = {
  getElementById: (id) => makeEl(),
  querySelector: () => makeEl(),
  querySelectorAll: () => [],
  addEventListener(type, fn) { (listeners["doc_" + type] = listeners["doc_" + type] || []).push(fn); },
  createElement: () => makeEl(),
  body: makeEl(),
};

const sandbox = {
  window: windowStub,
  document: documentStub,
  performance: windowStub.performance,
  Math, Date, JSON, console,
  requestAnimationFrame: windowStub.requestAnimationFrame,
  setInterval: () => 0, clearInterval() {}, setTimeout: () => 0, clearTimeout() {},
  matchMedia: windowStub.matchMedia,
};
sandbox.global = sandbox;
sandbox.globalThis = sandbox;
windowStub.document = documentStub;
vm.createContext(sandbox);

const files = ["utils", "audio", "input", "characters", "effects", "ball", "fighter", "ai", "stage", "ui", "game"];
for (const f of files) {
  const code = fs.readFileSync(path.join(__dirname, "..", "js", f + ".js"), "utf8");
  vm.runInContext(code, sandbox, { filename: f + ".js" });
}

const FCG = windowStub.FCG;
if (!FCG) throw new Error("FCG namespace missing");

// Build a Game instance manually (constructor already ran rAF stub harmlessly)
const canvas = makeEl();
const game = new FCG.Game(canvas);

let frames = 0, matches = 0;
function runMatch(id1, id2) {
  game.mode = "arcade";
  game.pick1Id = id1; game.pick2Id = id2;
  game.ladderList = [id2]; game.ladderIndex = 0;
  game._beginMatch();
  // make BOTH sides AI so the fight actually progresses
  game.fighters[0].controller = new FCG.AIController(0.8);
  game.fighters[1].controller = new FCG.AIController(0.8);

  let safety = 0;
  let kos = 0, timeovers = 0, lastPhase = "";
  while (game.state !== "result" && safety < 40000) {
    // force supers periodically to exercise every super type
    if (safety % 70 === 0) { game.fighters[0].meter = 100; game.fighters[1].meter = 100; }
    if (game.phase !== lastPhase) {
      if (game.phase === "ko") kos++;
      if (game.phase === "timeover") timeovers++;
      lastPhase = game.phase;
    }
    game._step();
    game._render();
    frames++; safety++;
  }
  process.stdout.write(`  ${id1} vs ${id2}: KOs=${kos} timeovers=${timeovers} wins=${JSON.stringify(game.wins)}\n`);
  matches++;
  if (game.state !== "result") throw new Error(`Match ${id1} vs ${id2} did not finish (state=${game.state}, wins=${game.wins})`);
  // exercise result -> rematch path once
  game._render();
}

const roster = FCG.CHARACTERS.map((c) => c.id);
for (let i = 0; i < roster.length; i++) {
  const a = roster[i];
  const b = roster[(i + 1) % roster.length];
  runMatch(a, b);
}

// Exercise menu screens render without error
["title", "howto", "select", "vs", "pause", "result"].forEach((s) => {
  game.state = s;
  game._render();
});

console.log(`SMOKE OK — ${matches} matches simulated, ${frames} frames stepped+rendered.`);
console.log(`final wins=${JSON.stringify(game.wins)} state=${game.state}`);
