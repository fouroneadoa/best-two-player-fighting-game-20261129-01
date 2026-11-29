// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, fight, paused and match over.
// ?seed=N fixes the match. ?shot=start|play|clash|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, resetWorld, stepWorld, PHASE_FIGHT, PHASE_MATCH_END, EVENT_MATCH, EVENT_ROUND } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_MODE_VS, ACTION_MODE_CPU, ACTION_REMATCH, ACTION_QUIT, createInput } from './input.js';
import { createBrain, brainInput, blankInput } from './ai.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try { return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0; }
  catch { return 0; }
}
function saveBest(value) {
  try { window.localStorage.setItem(BEST_KEY, String(value)); } catch { /* private windows */ }
}

function runShot(name) {
  const scene = stageShot(name, world, stepWorld);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, 0);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let mode = 'cpu'; // 'cpu' (P2 is the CPU) or 'versus' (two humans)
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let brain2 = createBrain(createRandom(seed + 7), 0.75);

  function announce(message) { status.textContent = message; }

  function startMatch(vsMode) {
    mode = vsMode;
    resetWorld(world);
    brain2 = createBrain(createRandom((seed + Math.floor(Math.random() * 100000)) >>> 0), 0.75);
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce(`Fighting. ${mode === 'versus' ? 'Two players.' : 'You are Pyra against the CPU.'}`);
  }

  function endMatch() {
    screen = SCREEN_OVER;
    const wins = world.matchWinner === world.p1 ? 1 : 0;
    if (wins && mode === 'cpu') { best += 1; saveBest(best); }
    audio.ko();
    announce(`${world.matchWinner.def.name} wins the match.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM) {
      audio.unlock();
      if (screen === SCREEN_TITLE) startMatch('cpu');
      else if (screen === SCREEN_OVER) startMatch(mode);
    }
    if (actions & ACTION_MODE_VS && screen === SCREEN_TITLE) startMatch('versus');
    if (actions & ACTION_MODE_CPU && screen === SCREEN_TITLE) startMatch('cpu');
    if (actions & ACTION_REMATCH && screen === SCREEN_OVER) startMatch(mode);
    if (actions & ACTION_QUIT && (screen === SCREEN_OVER || screen === SCREEN_PAUSED)) { screen = SCREEN_TITLE; announce('Ember Clash. Press 1 for two players, 2 against the CPU.'); }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; announce('Paused.'); }
      else if (screen === SCREEN_PAUSED) { screen = SCREEN_PLAY; announce('Playing.'); }
    }
  }

  function step() {
    const in1 = input.playerInput(1);
    const in2 = mode === 'versus' ? input.playerInput(2) : brainInput(brain2, world.p2, world.p1, world);
    const events = stepWorld(world, in1, in2);
    if (events & EVENT_ROUND) audio.round();
    if (events & EVENT_MATCH) endMatch();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) { step(); accumulator -= STEP; }
    } else if (screen === SCREEN_TITLE) {
      // Attract mode: the world idles behind the title.
      while (accumulator >= STEP) { stepWorld(world, blankInput(), blankInput()); accumulator -= STEP; }
    } else accumulator = 0;
    renderer.draw(world, screen, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; announce('Paused.'); }
  });

  announce('Ember Clash. Press 1 for two players, 2 against the CPU, or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
