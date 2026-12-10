"use strict";
// A tiny, no-lose side-scrolling beat 'em up. Plain canvas, no libraries, no network.
const CFG = window.CONFIG;
const W = 640, H = 360;
const TOP = 248, BOTTOM = 338;          // walkable depth lane
const HERO_H = 112;
const FONT = '"Trebuchet MS", "PingFang SC", "Microsoft YaHei", sans-serif';
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

// ---------- sprites ----------
const sprites = {};
for (const n of ["idle", "three_quarter", "side", "wave", "walk", "run", "jump", "victory"]) {
  sprites[n] = new Image();
  sprites[n].src = `sprites/${n}.png`;
}

// ---------- screen ----------
function resize() {
  const s = Math.min(innerWidth / W, innerHeight / H);
  const dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.style.width = `${W * s}px`;
  canvas.style.height = `${H * s}px`;
  canvas.width = Math.round(W * s * dpr);
  canvas.height = Math.round(H * s * dpr);
  ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
}
addEventListener("resize", resize);
resize();

// ---------- sound (synthesised, no files) ----------
let audio = null, muted = false;
const clips = {};
for (const [id, src] of Object.entries(CFG.recordings)) clips[id] = new Audio(src);
let clipsUnlocked = false;
function unlockAudio() {
  if (!clipsUnlocked) {            // phones only let a clip play later if it was touched during a tap
    clipsUnlocked = true;
    for (const c of Object.values(clips)) { c.muted = true; c.play().then(() => { c.pause(); c.currentTime = 0; c.muted = false; }).catch(() => {}); }
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!audio && AC) audio = new AC();
  if (audio && audio.state === "suspended") audio.resume();
}
function tone(freq, dur, { type = "square", vol = 0.06, when = 0, to = freq } = {}) {
  if (!audio || muted) return;
  const t = audio.currentTime + when;
  const osc = audio.createOscillator(), gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain).connect(audio.destination);
  osc.start(t);
  osc.stop(t + dur);
}
// Mandarin words: a family recording if there is one, otherwise the device's own Mandarin voice.
function mandarinVoice(voices) {
  const zh = voices.filter((v) => /^(zh|cmn)([-_](CN|TW|SG|Hans)|$)/i.test(v.lang)); // not zh-HK, which is Cantonese
  zh.sort((a, b) => /CN|Hans/i.test(b.lang) - /CN|Hans/i.test(a.lang) || b.localService - a.localService);
  return zh[0];
}
function tts(text) {
  const synth = window.speechSynthesis;
  if (!synth) return;
  const voices = synth.getVoices(), voice = mandarinVoice(voices);
  if (voices.length && !voice) return;          // better silent than an English voice guessing
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "zh-CN";
  if (voice) u.voice = voice;
  u.rate = 0.8;
  synth.cancel();
  synth.speak(u);
}
function speak(id, text) {
  if (muted) return;
  const clip = clips[id];
  if (!clip) return tts(text);
  clip.currentTime = 0;
  clip.play().catch(() => tts(text));
}
const NUMBERS = ["一", "二", "三", "四", "五"];
const NUMBER_PINYIN = ["yī", "èr", "sān", "sì", "wǔ"];
const sfx = {
  swing: () => tone(300, 0.08, { to: 600, vol: 0.03 }),
  hit: () => tone(220, 0.12, { to: 90 }),
  jump: () => tone(260, 0.18, { to: 620, type: "triangle", vol: 0.08 }),
  bump: () => tone(150, 0.2, { to: 70, type: "sawtooth", vol: 0.04 }),
  pop: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.12, { when: i * 0.06, type: "triangle", vol: 0.09 })),
  treat: () => tone(880, 0.1, { to: 1320, type: "triangle", vol: 0.07 }),
  power: () => [262, 330, 392, 523, 659, 784].forEach((f, i) => tone(f, 0.14, { when: i * 0.05, vol: 0.05 })),
  candle: () => [392, 523, 659, 784].forEach((f, i) => tone(f, 0.2, { when: i * 0.1 })),
};
function birthdaySong() {
  const G = 392, A = 440, B = 494, C = 523, D = 587, E = 659, F = 698, G5 = 784;
  const notes = [[G, .75], [G, .25], [A, 1], [G, 1], [C, 1], [B, 2], [G, .75], [G, .25], [A, 1], [G, 1], [D, 1], [C, 2],
    [G, .75], [G, .25], [G5, 1], [E, 1], [C, 1], [B, 1], [A, 2], [F, .75], [F, .25], [E, 1], [C, 1], [D, 1], [C, 3]];
  let at = 2.6;                       // after the spoken greeting
  for (const [f, beats] of notes) {
    tone(f, beats * 0.42, { when: at, type: "triangle", vol: 0.12 });
    at += beats * 0.45;
  }
}

// ---------- level ----------
const WAVES = [
  { at: 260, foes: ["bunny", "bunny"] },
  { at: 820, foes: ["bunny", "sock", "bunny"] },
  { at: 1420, foes: ["clock", "bunny", "clock"] },
  { at: 2020, foes: ["sock", "clock", "sock"] },
  { at: 2640, foes: ["jelly", "bunny", "bunny"] },
];
const CAKE_X = 3180;
const KINDS = {
  bunny: { hp: 2, speed: 0.8, r: 22, h: 42 },
  sock: { hp: 3, speed: 0.6, r: 24, h: 66 },
  clock: { hp: 2, speed: 1.1, r: 21, h: 50 },
  jelly: { hp: 10, speed: 0.5, r: 52, h: 110 },
};

// ---------- state ----------
let G;
function newGame(screen = "title") {
  G = {
    screen, t: 0, cam: 0, wave: 0, fighting: false, cheer: 0, treats: 0, candles: 0,
    blown: 0, blowWait: 0, partyT: 0, hitId: 0,
    meter: 0, power: 0, badge: null, card: null, dropped: 0, healthy: 0,
    dino: { x: 40, y: 306 },
    hero: { x: 90, y: 300, z: 0, vz: 0, face: 1, attack: 0, stun: 0, kx: 0, moving: false },
    foes: [], drops: [], bits: [], texts: [],
  };
}

// ---------- input ----------
const keys = new Set();
const touch = { stickId: null, ox: 0, oy: 0, x: 0, y: 0, used: matchMedia("(pointer: coarse)").matches };
let wantPunch = false, wantJump = false;
const PUNCH_BTN = { x: 578, y: 298, r: 40 };
const JUMP_BTN = { x: 492, y: 322, r: 30 };
const MUTE_BTN = { x: 616, y: 22, r: 18 };

function toggleMute() {
  muted = !muted;
  if (muted && window.speechSynthesis) speechSynthesis.cancel();
}
function press(action) {
  unlockAudio();
  if (G.screen === "title") { newGame("play"); sfx.candle(); speak("name", CFG.nameHanzi || CFG.name); return; }
  if (G.screen === "cake") { if (action === "punch") blow(); return; }
  if (G.screen === "party") { if (G.partyT > 240) newGame("title"); return; }
  if (action === "punch") wantPunch = true;
  if (action === "jump") wantJump = true;
}
addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();
  if (k.startsWith("arrow") || k === " ") e.preventDefault();
  keys.add(k);
  if (e.repeat) return;
  if ([" ", "z", "j", "enter"].includes(k)) press("punch");
  if (["x", "k"].includes(k)) press("jump");
  if (k === "m") toggleMute();
});
addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
addEventListener("blur", () => { keys.clear(); touch.stickId = null; });

function point(e) {
  const b = canvas.getBoundingClientRect();
  return { x: (e.clientX - b.left) * W / b.width, y: (e.clientY - b.top) * H / b.height };
}
const inside = (p, c, pad = 14) => Math.hypot(p.x - c.x, p.y - c.y) <= c.r + pad;

addEventListener("pointerdown", (e) => {
  e.preventDefault();
  const p = point(e);
  if (e.pointerType === "touch") touch.used = true;
  if (inside(p, MUTE_BTN, 6)) { toggleMute(); return; }
  if (G.screen !== "play") { press("punch"); return; }
  if (inside(p, JUMP_BTN)) press("jump");
  else if (inside(p, PUNCH_BTN) || p.x > W / 2) press("punch");
  else {
    unlockAudio();
    Object.assign(touch, { stickId: e.pointerId, ox: p.x, oy: p.y, x: 0, y: 0 });
  }
}, { passive: false });
addEventListener("pointermove", (e) => {
  if (e.pointerId !== touch.stickId) return;
  const p = point(e);
  touch.x = Math.max(-1, Math.min(1, (p.x - touch.ox) / 34));
  touch.y = Math.max(-1, Math.min(1, (p.y - touch.oy) / 34));
});
function release(e) { if (e.pointerId === touch.stickId) { touch.stickId = null; touch.x = touch.y = 0; } }
addEventListener("pointerup", release);
addEventListener("pointercancel", release);
addEventListener("contextmenu", (e) => e.preventDefault());

// ---------- helpers ----------
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function burst(x, y, n, colors = ["#ff6b6b", "#ffd93d", "#6bcB77", "#4d96ff", "#ff8fd0"]) {
  for (let i = 0; i < n; i++) {
    G.bits.push({ x, y, vx: rand(-3, 3), vy: rand(-5, -1), life: rand(30, 70), c: colors[i % colors.length] });
  }
}
function say(text, x, y, color = "#fff") { G.texts.push({ text, x, y, color, life: 50 }); }

function spawnWave() {
  const w = WAVES[G.wave];
  if (G.wave === WAVES.length - 1 && !G.power) G.meter = 3;   // the big one always comes with a power-up
  w.foes.forEach((kind, i) => {
    const k = KINDS[kind];
    G.foes.push({
      kind, ...k, maxHp: k.hp,
      x: G.cam + W + 40 + i * 70, y: TOP + 15 + ((i * 41) % 70), z: 0,
      kx: 0, hurt: 0, wind: 0, rest: 60 + i * 40, happy: 0, lastHit: -1, phase: rand(0, 6),
    });
  });
}

// ---------- update ----------
function update() {
  G.t++;
  for (const b of G.bits) { b.x += b.vx; b.y += b.vy; b.vy += 0.15; b.life--; }
  G.bits = G.bits.filter((b) => b.life > 0);
  for (const t of G.texts) { t.y -= 0.6; t.life--; }
  G.texts = G.texts.filter((t) => t.life > 0);
  if (G.screen === "cake") { if (G.blowWait > 0 && --G.blowWait === 0 && G.blown >= WAVES.length) startParty(); return; }
  if (G.screen === "party") {
    G.partyT++;
    if (G.partyT % 25 === 0) burst(rand(60, W - 60), rand(40, 150), 30);
    return;
  }
  if (G.screen !== "play") return;
  updateHero();
  updateFoes();
  updateDrops();
  updatePower();
  updateDino();
  updateWaves();
}

function updatePower() {
  const h = G.hero;
  if (G.card && --G.card.life <= 0) G.card = null;
  if (G.power > 0) G.power--;
  if (G.meter >= 3 && !G.badge && !G.power) {
    G.badge = { x: clamp(h.x + h.face * 90, G.cam + 50, G.cam + W - 50), y: h.y, z: 170, age: 0 };
  }
  const b = G.badge;
  if (!b) return;
  b.age++;
  b.z = Math.max(0, b.z - 4);
  if (b.age > 120) { b.x += clamp(h.x - b.x, -3, 3); b.y += clamp(h.y - b.y, -2, 2); }
  if (b.z < 30 && Math.abs(b.x - h.x) < 36 && Math.abs(b.y - h.y) < 30) {
    G.badge = null;
    G.meter = 0;
    G.power = 480;
    sfx.power();
    speak("power", `${CFG.nameHanzi || CFG.name}，加油！`);
    burst(h.x, h.y - 70, 40, ["#e53935", "#ffd93d"]);
    G.card = { zh: `${CFG.nameHanzi} 加油!`, pinyin: "POWER UP", life: 110, color: "#e53935" };
  }
}

function updateDino() {
  const h = G.hero, d = G.dino;
  d.x += (h.x - h.face * 54 - d.x) * 0.07;
  d.y += (clamp(h.y + 7, TOP, BOTTOM) - d.y) * 0.07;
}

function updateHero() {
  const h = G.hero;
  let dx = (keys.has("arrowright") || keys.has("d")) - (keys.has("arrowleft") || keys.has("a"));
  let dy = (keys.has("arrowdown") || keys.has("s")) - (keys.has("arrowup") || keys.has("w"));
  if (touch.stickId !== null) { dx = Math.abs(touch.x) > 0.25 ? touch.x : 0; dy = Math.abs(touch.y) > 0.25 ? touch.y : 0; }
  if (h.stun > 0) { h.stun--; dx = dy = 0; }
  h.moving = dx !== 0 || dy !== 0;
  if (dx) h.face = Math.sign(dx);

  if (wantJump && h.z === 0) { h.vz = 7.5; sfx.jump(); }
  if (wantPunch && h.attack === 0) {
    h.attack = 18;
    G.hitId++;
    sfx.swing();
    // Little hands, little aim: turn toward the closest monster nearby.
    const near = G.foes.filter((f) => !f.happy && Math.abs(f.x - h.x) < 100 && Math.abs(f.y - h.y) < 40)
      .sort((a, b) => Math.abs(a.x - h.x) - Math.abs(b.x - h.x))[0];
    if (near) h.face = near.x >= h.x ? 1 : -1;
  }
  wantJump = wantPunch = false;

  h.x += dx * (G.power ? 3.6 : 2.8) + h.kx;
  h.y = clamp(h.y + dy * 2, TOP, BOTTOM);
  h.kx *= 0.85;
  if (h.z > 0 || h.vz > 0) {
    h.z += h.vz;
    h.vz -= 0.45;
    if (h.z <= 0) { h.z = 0; h.vz = 0; }
  }
  const maxX = G.fighting ? G.cam + W - 70 : CAKE_X;
  h.x = clamp(h.x, G.cam + 30, maxX);
  if (h.attack > 0) h.attack--;
  if (!G.fighting) G.cam = Math.max(G.cam, Math.min(h.x - 220, CAKE_X - 420));
}

function updateFoes() {
  const h = G.hero;
  const swinging = h.attack > 4 && h.attack < 15;
  let someoneWinding = G.foes.some((f) => f.wind > 0);
  for (const f of G.foes) {
    f.phase += 0.12;
    if (f.happy) { f.happy++; f.z += 1.2; continue; }
    f.x += f.kx;
    f.kx *= 0.85;
    if (!f.entered) f.x -= 2; // march into view even if the hero is waiting at the edge
    if (f.hurt > 0) f.hurt--;

    const ahead = (f.x - h.x) * h.face;
    if (swinging && f.lastHit !== G.hitId && ahead > -20 && ahead < 55 + f.r + (G.power ? 30 : 0) && Math.abs(f.y - h.y) < 26 + f.r / 2 && h.z < f.h) {
      f.lastHit = G.hitId;
      f.hp -= G.power ? 2 : 1;
      f.hurt = 18;
      f.wind = 0;
      f.rest = 70;
      f.kx = h.face * (f.kind === "jelly" ? 3 : 7);
      sfx.hit();
      say(["POW!", "BAM!", "咚!"][G.hitId % 3], f.x, f.y - f.h - 6, "#ffd93d");
      burst(f.x, f.y - f.h / 2, 6, ["#fff", "#ffd93d"]);
      if (f.hp <= 0) cheerUp(f);
      continue;
    }

    const dx = h.x - f.x, dy = h.y - f.y, stop = f.r + 24;
    if (f.wind > 0) {
      if (--f.wind === 0) {
        f.rest = 130;
        if (Math.abs(dx) < stop + 18 && Math.abs(dy) < 28 && h.z < 25 && !G.power) {
          h.kx = Math.sign(dx || 1) * 5;
          h.stun = 18;
          sfx.bump();
          say("oof!", h.x, h.y - HERO_H, "#fff");
        }
      }
    } else if (f.hurt === 0) {
      if (Math.abs(dx) > stop) f.x += Math.sign(dx) * f.speed;
      if (Math.abs(dy) > 4) f.y += Math.sign(dy) * f.speed * 0.6;
      if (f.rest > 0) f.rest--;
      else if (!someoneWinding && Math.abs(dx) <= stop + 4 && Math.abs(dy) < 24) { f.wind = 45; someoneWinding = true; }
    }
    // Once a monster has walked in, keep it fully on screen so it can always be reached.
    const edge = G.cam + W - f.r - 24;
    if (f.x <= edge) f.entered = true;
    f.x = clamp(f.x, G.cam + 20, f.entered ? edge : G.cam + W + 400);
    f.y = clamp(f.y, TOP, BOTTOM);
  }
  G.foes = G.foes.filter((f) => f.happy < 70);
}

function cheerUp(f) {
  f.happy = 1;
  sfx.pop();
  burst(f.x, f.y - f.h / 2, 30);
  const n = f.kind === "jelly" ? 6 : 1;
  for (let i = 0; i < n; i++) {
    G.drops.push({ x: f.x + rand(-40, 40) * (n > 1), y: clamp(f.y + rand(-20, 20), TOP, BOTTOM), z: 30, vz: 4,
      age: 0, food: CFG.foods[G.dropped++ % CFG.foods.length] });
  }
}

function updateDrops() {
  const h = G.hero;
  for (const d of G.drops) {
    d.z += d.vz;
    d.vz -= 0.35;
    if (d.z <= 0) { d.z = 0; d.vz = 0; }
    d.x = clamp(d.x, G.cam + 30, G.cam + W - 30);
    if (++d.age > 150) { d.x += clamp(h.x - d.x, -4, 4); d.y += clamp(h.y - d.y, -3, 3); } // food comes to him
    if (d.z < 20 && Math.abs(d.x - h.x) < 30 && Math.abs(d.y - h.y) < 24) eat(d);
  }
  G.drops = G.drops.filter((d) => !d.got);
}

function eat(d) {
  d.got = true;
  G.treats++;
  sfx.treat();
  speak(d.food.id, d.food.zh);
  G.card = { icon: d.food.icon, zh: d.food.zh, pinyin: d.food.pinyin, life: 100, color: d.food.healthy ? "#2e9e4f" : "#243a6b" };
  if (d.food.healthy) {
    G.healthy++;
    if (!G.power) G.meter = Math.min(3, G.meter + 1);
  }
}

function updateWaves() {
  const w = WAVES[G.wave];
  if (G.cheer > 0) G.cheer--;
  if (!G.fighting && w && G.hero.x >= w.at) { G.fighting = true; spawnWave(); }
  if (G.fighting && G.foes.every((f) => f.happy)) {
    G.fighting = false;
    G.wave++;
    G.candles++;
    G.cheer = 70;
    sfx.candle();
    speak(`n${G.candles}`, NUMBERS[G.candles - 1]);
  }
  if (G.wave >= WAVES.length && G.hero.x >= CAKE_X - 90) {
    G.screen = "cake";
    touch.stickId = null;
    G.blowWait = 40;
  }
}

function blow() {
  if (G.blowWait > 0 || G.blown >= WAVES.length) return;
  G.blown++;
  G.blowWait = G.blown >= WAVES.length ? 60 : 12;
  tone(900, 0.25, { to: 200, type: "sawtooth", vol: 0.03 });
  tone(330 + G.blown * 90, 0.2, { type: "triangle", vol: 0.1, when: 0.05 });
  speak(`n${G.blown}`, NUMBERS[G.blown - 1]);
}
function startParty() {
  G.screen = "party";
  burst(W / 2, 120, 80);
  speak("birthday", `${CFG.nameHanzi}，${CFG.greetingHanzi}！`);
  birthdaySong();
}

// ---------- drawing ----------
function oval(x, y, rx, ry, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}
function rect(x, y, w, h, color) { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); }
function label(text, x, y, size, color = "#fff", stroke = "#1d2547") {
  ctx.font = `bold ${size}px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineWidth = Math.max(3, size / 6);
  ctx.lineJoin = "round";
  ctx.strokeStyle = stroke;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// Repeat something across the screen with parallax.
function repeat(spacing, factor, fn) {
  const off = G.cam * factor;
  for (let i = Math.floor(off / spacing) - 1; i * spacing - off < W + spacing; i++) fn(i * spacing - off, i);
}

const THEMES = {
  park() {
    rect(0, 0, W, 232, "#9bd8ff");
    repeat(230, 0.15, (x, i) => { const y = 50 + (Math.abs(i) % 3) * 18; oval(x, y, 34, 14, "#fff"); oval(x + 22, y - 8, 22, 14, "#fff"); });
    repeat(260, 0.3, (x) => oval(x, 235, 170, 75, "#7fc97a"));
    repeat(190, 0.6, (x) => { rect(x - 6, 160, 12, 74, "#8a5a3b"); oval(x, 145, 40, 36, "#3f9e5a"); oval(x - 14, 138, 20, 18, "#55b86c"); });
    rect(0, 230, W, 130, "#8fd06a");
    rect(0, 244, W, 100, "#e8d3a2");
    repeat(90, 1, (x, i) => oval(x, 262 + (Math.abs(i) % 4) * 22, 9, 3, "#d4bb85"));
  },
  market() {
    rect(0, 0, W, 232, "#2b2d5c");
    repeat(70, 0.1, (x, i) => oval(x, 20 + Math.abs((i * 53) % 90), 1.5, 1.5, "#fff6c2"));
    repeat(150, 0.35, (x, i) => {
      const hh = 70 + Math.abs((i * 37) % 60);
      rect(x, 232 - hh, 110, hh, "#43467d");
      for (let k = 0; k < 6; k++) rect(x + 14 + (k % 3) * 32, 242 - hh + Math.floor(k / 3) * 26, 14, 14, "#ffd98a");
    });
    repeat(170, 0.7, (x, i) => {
      rect(x, 175, 110, 57, "#7a4b63");
      for (let k = 0; k < 5; k++) rect(x - 6 + k * 24.4, 158, 24.4, 22, k % 2 ? "#fff" : "#e5484d");
      label(["包子", "果汁", "玩具"][Math.abs(i) % 3], x + 55, 205, 20, "#ffe9a8");
    });
    repeat(80, 0.85, (x) => { rect(x, 118, 80, 2, "#222"); oval(x + 40, 134, 13, 15, "#ef4a3c"); rect(x + 33, 118, 14, 4, "#f5c04a"); rect(x + 38, 148, 4, 9, "#f5c04a"); });
    rect(0, 232, W, 128, "#7d7a96");
    repeat(64, 1, (x) => rect(x, 232, 2, 128, "#6c6985"));
    rect(0, 288, W, 2, "#6c6985");
  },
  party() {
    rect(0, 0, W, 232, "#ffe3ef");
    repeat(40, 0.3, (x) => rect(x, 0, 18, 232, "#ffd3e5"));
    const colors = ["#ff6b6b", "#ffd93d", "#6bcb77", "#4d96ff"];
    repeat(44, 0.5, (x, i) => {
      ctx.fillStyle = colors[Math.abs(i) % 4];
      ctx.beginPath(); ctx.moveTo(x, 28); ctx.lineTo(x + 36, 28); ctx.lineTo(x + 18, 58); ctx.fill();
    });
    rect(0, 27, W, 3, "#7a4b63");
    repeat(210, 0.6, (x, i) => {
      for (let k = 0; k < 3; k++) {
        const bx = x + k * 26, by = 110 + (k % 2) * 22 + Math.sin(G.t / 30 + i + k) * 4;
        rect(bx, by + 18, 1, 60, "#999"); oval(bx, by, 15, 19, colors[Math.abs(i + k) % 4]);
      }
    });
    rect(0, 232, W, 128, "#c98f5f");
    repeat(70, 1, (x) => rect(x, 232, 2, 128, "#b57c4e"));
  },
};

function background() {
  // Blend from one place to the next as the camera moves.
  const stops = [[0, "park"], [1050, "market"], [2100, "party"]];
  let i = stops.length - 1;
  while (stops[i][0] > G.cam) i--;
  const fade = i === 0 ? 1 : Math.min(1, (G.cam - stops[i][0]) / 220);
  if (fade < 1) THEMES[stops[i - 1][1]]();
  ctx.globalAlpha = fade;
  THEMES[stops[i][1]]();
  ctx.globalAlpha = 1;
}

function face(x, y, s, mood) {
  ctx.strokeStyle = "#26203a";
  ctx.lineWidth = 2.5;
  ctx.lineCap = "round";
  for (const side of [-1, 1]) {
    if (mood === "happy") { ctx.beginPath(); ctx.arc(x + side * s, y, s * 0.45, Math.PI, 0); ctx.stroke(); }
    else {
      oval(x + side * s, y, s * 0.34, s * 0.42, "#26203a");
      if (mood === "grumpy") { ctx.beginPath(); ctx.moveTo(x + side * s * 1.6, y - s * 1.1); ctx.lineTo(x + side * s * 0.4, y - s * 0.55); ctx.stroke(); }
    }
  }
  ctx.beginPath();
  if (mood === "happy") ctx.arc(x, y + s * 0.6, s * 0.7, 0, Math.PI);
  else if (mood === "ouch") ctx.arc(x, y + s * 1.1, s * 0.3, 0, Math.PI * 2);
  else ctx.arc(x, y + s * 1.5, s * 0.6, Math.PI * 1.2, Math.PI * 1.8);
  ctx.stroke();
}

function drawFoe(f) {
  const x = f.x - G.cam, y = f.y - f.z;
  const mood = f.happy ? "happy" : f.hurt ? "ouch" : "grumpy";
  const hop = f.happy ? 0 : Math.abs(Math.sin(f.phase)) * 4;
  if (!f.happy) oval(x, f.y + 2, f.r, 6, "rgba(0,0,0,.2)");
  ctx.save();
  ctx.globalAlpha = f.happy ? Math.max(0, 1 - f.happy / 70) : 1;
  ctx.translate(x + (f.wind ? Math.sin(G.t) * 2.5 : 0), y - hop);
  if (f.kind === "bunny") {
    const c = f.hurt ? "#e7e2f0" : "#b9b2c8";
    for (const s of [-1, 1]) oval(s * 9, -40, 6, 15, c);
    for (const [a, b, r] of [[-12, -15, 13], [12, -15, 13], [0, -24, 17], [0, -12, 17]]) oval(a, b, r, r, c);
    face(0, -22, 6, mood);
  } else if (f.kind === "sock") {
    const c = f.hurt ? "#bfe6ff" : "#6fb7e8";
    rect(-14, -60, 28, 44, c);
    oval(0, -16, 14, 16, c);
    oval(12, -11, 19, 11, c);
    rect(-14, -62, 28, 8, "#fff");
    rect(-14, -50, 28, 5, "#ff6b6b");
    oval(25, -10, 7, 9, "#ff6b6b");
    face(0, -32, 5.5, mood);
    if (!f.happy) {                     // stink lines
      ctx.strokeStyle = "#8a9a3b"; ctx.lineWidth = 2;
      for (const sx of [-22, 22]) {
        ctx.beginPath(); ctx.moveTo(sx, -48);
        ctx.quadraticCurveTo(sx + 6, -56, sx, -62); ctx.quadraticCurveTo(sx - 6, -68, sx, -74); ctx.stroke();
      }
    }
  } else if (f.kind === "clock") {
    for (const s of [-1, 1]) { oval(s * 14, -45, 8, 8, "#f5c04a"); rect(s * 10 - 2, -8, 4, 8, "#26203a"); }
    oval(0, -26, 21, 21, "#e5484d");
    oval(0, -26, 16, 16, f.hurt ? "#ffe9a8" : "#fffdf3");
    face(0, -29, 5.5, mood);
  } else {
    const wob = Math.sin(f.phase) * 4;
    ctx.fillStyle = f.hurt ? "#ffb0d8" : "#f2709f";
    ctx.beginPath();
    ctx.moveTo(-56 - wob, 0);
    ctx.bezierCurveTo(-58 - wob, -80, -30, -108 + wob, 0, -108 + wob);
    ctx.bezierCurveTo(30, -108 + wob, 58 + wob, -80, 56 + wob, 0);
    ctx.fill();
    oval(-22, -82, 9, 14, "rgba(255,255,255,.45)");
    ctx.fillStyle = "#f5c04a";
    ctx.beginPath();
    for (const [px, py] of [[-22, -102], [-24, -126], [-11, -114], [0, -132], [11, -114], [24, -126], [22, -102]]) ctx.lineTo(px, py + wob);
    ctx.fill();
    face(0, -62, 13, mood);
  }
  ctx.restore();
  if (f.wind) label("!", x, y - f.h - 20, 26, "#ff5a5a", "#fff");
  if (f.happy) label("❤", x + 18, y - f.h - 6, 20, "#ff5a8a", "#fff");
  if (f.kind === "jelly" && !f.happy) {
    rect(x - 40, y - 150, 80, 8, "#1d2547");
    rect(x - 38, y - 148, 76 * f.hp / f.maxHp, 4, "#ffd93d");
  }
}

function sprite(name, x, y, height, face = 1) {
  const img = sprites[name];
  if (!img.complete || !img.naturalWidth) return;
  const w = img.naturalWidth * height / img.naturalHeight;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(face, 1);
  ctx.drawImage(img, -w / 2, -height, w, height);
  ctx.restore();
}

function drawHero() {
  const h = G.hero, x = h.x - G.cam;
  oval(x, h.y + 2, 24 - h.z / 12, 6, "rgba(0,0,0,.25)");
  let name = "idle", bob = Math.sin(G.t / 20) * 1.2, lunge = 0;
  if (h.z > 0) name = "jump";
  else if (h.attack > 0) name = "run";
  else if (h.moving) { name = Math.floor(G.t / 9) % 2 ? "walk" : "three_quarter"; bob = -Math.abs(Math.sin(G.t * Math.PI / 9)) * 4; }
  else if (G.cheer > 0) name = "victory";
  if (h.attack > 0) lunge = Math.sin((18 - h.attack) / 18 * Math.PI) * 10;
  const size = G.power ? HERO_H * 1.3 : HERO_H;
  const glow = G.power > 90 || (G.power && G.t % 16 < 8);
  if (glow) oval(x, h.y - h.z - size / 2, size * 0.5 + Math.sin(G.t / 4) * 4, size * 0.62, "rgba(229,57,53,.35)");
  sprite(name, x + lunge * h.face, h.y - h.z + bob + 3, size, name === "victory" || name === "idle" ? 1 : h.face);
  if (G.power) label(CFG.nameHanzi, x, h.y - h.z - size - 14, 24, "#e53935", "#fff");
  if (h.attack > 4 && h.attack < 15) {
    const px = x + h.face * 52, py = h.y - h.z - 48;
    ctx.fillStyle = "#ffd93d";
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const r = i % 2 ? 8 : 19, a = i * Math.PI / 8;
      ctx.lineTo(px + Math.cos(a) * r, py + Math.sin(a) * r);
    }
    ctx.fill();
    oval(px, py, 6, 6, "#fff");
  }
}

function drawDino() {
  const d = G.dino, h = G.hero;
  const hop = h.moving || G.power ? Math.abs(Math.sin(G.t / 7)) * 7 : 0;
  oval(d.x - G.cam, d.y + 2, 18, 5, "rgba(0,0,0,.2)");
  ctx.save();
  ctx.translate(d.x - G.cam, d.y - hop);
  ctx.scale(h.face, 1);
  ctx.fillStyle = "#4fb35f";
  ctx.beginPath(); ctx.moveTo(-10, -22); ctx.lineTo(-36, -8); ctx.lineTo(-8, -8); ctx.fill();
  for (const sx of [-14, -5, 4]) { ctx.fillStyle = "#ffb020"; ctx.beginPath(); ctx.moveTo(sx, -28); ctx.lineTo(sx + 5, -37); ctx.lineTo(sx + 10, -28); ctx.fill(); }
  rect(-10, -10, 7, 10, "#3f9150"); rect(5, -10, 7, 10, "#3f9150");
  oval(0, -18, 17, 14, "#5bc46c");
  oval(2, -14, 10, 8, "#d8f3a8");
  oval(15, -34, 13, 11, "#5bc46c");
  oval(19, -37, 3, 3.5, "#26203a");
  oval(20, -38, 1, 1, "#fff");
  ctx.strokeStyle = "#26203a"; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(21, -32, 4, 0.2, Math.PI * 0.8); ctx.stroke();
  ctx.restore();
}

function badge(x, y) {
  oval(x, y, 27 + Math.sin(G.t / 6) * 2, 27 + Math.sin(G.t / 6) * 2, "#ffd93d");
  oval(x, y, 23, 23, "#e53935");
  label(CFG.nameHanzi, x, y + 1, 20, "#fff", "#8e1b18");
}

function candle(x, y, lit, s = 1) {
  rect(x - 3 * s, y, 6 * s, 18 * s, "#4d96ff");
  rect(x - 3 * s, y + 5 * s, 6 * s, 3 * s, "#fff");
  if (lit) {
    const f = Math.sin(G.t / 5 + x) * s;
    oval(x, y - 7 * s + f / 2, 4 * s, 7 * s + f, "#ff9f1c");
    oval(x, y - 5 * s, 2 * s, 4 * s, "#ffe66d");
  }
}

function cake(x, y, litFrom) {
  oval(x, y + 2, 92, 12, "#e9e4f2");
  rect(x - 76, y - 52, 152, 52, "#f6c28b");
  rect(x - 76, y - 58, 152, 18, "#ff8fb1");
  for (let i = 0; i < 8; i++) oval(x - 66 + i * 19, y - 40, 8, 9, "#ff8fb1");
  for (let i = 0; i < 6; i++) oval(x - 55 + i * 22, y - 18, 5, 5, "#e5484d");
  for (let i = 0; i < WAVES.length; i++) candle(x - 52 + i * 26, y - 76, i >= litFrom);
}

function bits() {
  for (const b of G.bits) rect(b.x - (G.screen === "play" ? G.cam : 0), b.y, 5, 5, b.c);
}

function button(c, text, size) {
  oval(c.x, c.y, c.r, c.r, "rgba(255,255,255,.55)");
  label(text, c.x, c.y + 2, size);
}

function drawHud() {
  for (let i = 0; i < WAVES.length; i++) candle(22 + i * 20, 18, i < G.candles, 0.9);
  label(`🧺 ${G.treats}`, 156, 24, 18);
  // Power meter: three fruits or vegetables bring the red name badge.
  label(CFG.nameHanzi, 36, 56, 20, "#e53935", "#fff");
  for (let i = 0; i < 3; i++) {
    oval(74 + i * 18, 56, 8, 8, "#fff");
    oval(74 + i * 18, 56, 6, 6, G.power || i < G.meter ? "#e53935" : "#c9c3d6");
  }
  const c = G.card;
  if (c) {
    ctx.fillStyle = "rgba(255,255,255,.93)";
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(W / 2 - 105, 8, 210, 66, 16) : ctx.rect(W / 2 - 105, 8, 210, 66); ctx.fill();
    if (c.icon) label(c.icon, W / 2 - 72, 41, 34);
    label(c.zh, W / 2 + (c.icon ? 22 : 0), 32, 28, c.color, "#fff");
    label(c.pinyin, W / 2 + (c.icon ? 22 : 0), 60, 15, "#555", "#fff");
  }
  if (!G.fighting && G.hero.x > 100 && G.t % 60 < 40 && !c) {
    label(G.wave < WAVES.length ? "GO ➜" : "🎂 ➜", W - 62, 150, 28, "#ffd93d");
  }
  if (G.t < 260 && !c) {
    label(touch.used ? "👈 drag to walk    tap 👊" : "arrows: walk   SPACE: punch   X: jump", W / 2, 62, 18);
  }
  if (touch.used) {
    if (touch.stickId !== null) {
      oval(touch.ox, touch.oy, 40, 40, "rgba(255,255,255,.25)");
      oval(touch.ox + touch.x * 28, touch.oy + touch.y * 28, 18, 18, "rgba(255,255,255,.7)");
    }
    button(PUNCH_BTN, "👊", 34);
    button(JUMP_BTN, "⬆", 24);
  }
}

function drawPlay() {
  background();
  if (G.cam > CAKE_X - 900) cake(CAKE_X - G.cam, 262, 0);
  const actors = [
    ...G.foes.map((f) => ({ y: f.y, draw: () => drawFoe(f) })),
    ...G.drops.map((d) => ({ y: d.y, draw: () => {
      if (d.food.healthy) oval(d.x - G.cam, d.y - d.z - 12, 17, 17, "rgba(120,230,120,.55)");
      label(d.food.icon, d.x - G.cam, d.y - d.z - 12, 22);
    } })),
    { y: G.dino.y, draw: drawDino },
    ...(G.badge ? [{ y: G.badge.y + 1, draw: () => badge(G.badge.x - G.cam, G.badge.y - G.badge.z - 30) }] : []),
    { y: G.hero.y, draw: drawHero },
  ].sort((a, b) => a.y - b.y);
  actors.forEach((a) => a.draw());
  bits();
  for (const t of G.texts) label(t.text, t.x - G.cam, t.y, 20, t.color);
  drawHud();
}

function drawTitle() {
  background();
  oval(160, 332, 60, 12, "rgba(0,0,0,.25)");
  sprite("wave", 160, 334, 220 + Math.sin(G.t / 20) * 3);
  label(CFG.nameHanzi, 420, 66, 58, "#e53935", "#fff");
  label(CFG.name, 420, 122, 42, "#ffd93d");
  label(CFG.title, 420, 164, 28);
  const voices = window.speechSynthesis ? speechSynthesis.getVoices() : [];
  if (!Object.keys(clips).length && voices.length && !mandarinVoice(voices)) {
    label("No Mandarin voice on this device 此设备没有中文语音", W / 2, H - 12, 12); // a note for the grown-up
  }
  const s = 1 + Math.sin(G.t / 15) * 0.07;
  oval(420, 250, 46 * s, 46 * s, "#ff6b6b");
  ctx.fillStyle = "#fff";
  ctx.beginPath(); ctx.moveTo(405, 226); ctx.lineTo(405, 274); ctx.lineTo(447, 250); ctx.fill();
}

function drawCake() {
  rect(0, 0, W, H, "#2b2d5c");
  oval(W / 2, 215, 230, 150, "rgba(255,217,61,.13)");
  cake(W / 2, 300, G.blown);
  sprite("idle", 120, 330, 170);
  label("👆 Blow! 吹蜡烛!", W / 2, 60, 32);
  if (G.blown) {
    label(`${G.blown}  ${NUMBERS[G.blown - 1]}`, W / 2, 125, 56, "#ffd93d");
    label(NUMBER_PINYIN[G.blown - 1], W / 2, 172, 24);
  }
}

function drawParty() {
  THEMES.party();
  const hop = Math.abs(Math.sin(G.partyT / 14)) * 14;
  sprite("victory", 130, 336 - hop, 190);
  cake(490, 332, WAVES.length);
  bits();
  label(`${CFG.greeting}, ${CFG.name}!`, W / 2, 88, 40, "#ff5a8a", "#fff");
  label(`${CFG.nameHanzi}，${CFG.greetingHanzi}！`, W / 2, 140, 40, "#e53935", "#fff");
  label(`${CFG.foods.filter((f) => f.healthy).map((f) => f.icon).join("")}  × ${G.healthy}`, W / 2, 184, 22);
  if (CFG.from) label(CFG.from, W / 2, 216, 18);
  if (G.partyT > 240) label("↻", 320, 262, 44);
}

function draw() {
  if (G.screen === "title") drawTitle();
  else if (G.screen === "play") drawPlay();
  else if (G.screen === "cake") drawCake();
  else drawParty();
  label(muted ? "🔇" : "🔊", MUTE_BTN.x, MUTE_BTN.y, 20);
}

// ---------- loop ----------
newGame();
let last = performance.now(), lag = 0;
function frame(now) {
  lag = Math.min(lag + now - last, 100);
  last = now;
  while (lag >= 1000 / 60) { update(); lag -= 1000 / 60; }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
