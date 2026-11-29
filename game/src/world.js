// The match: two fighters, best-of-3 rounds, a 60-second clock, projectiles, hitstop,
// particles and the event log the audit strip reads. The world is a pure fixed-step
// simulation: the same seed and the same inputs always give the same match.
import { FIELD, STEP, MAX_HP, METER_MAX, ROUND_TIME, ROUNDS_TO_WIN } from './config.js';
import { createFighter, resetFighterForRound, tryAttack, applyHit, stepFighter, STATE_ATTACK, STATE_KO, STATE_WIN, STATE_IDLE } from './fighter.js';
import { randomInt } from './random.js';

export const PHASE_INTRO = 'intro';
export const PHASE_FIGHT = 'fight';
export const PHASE_ROUND_END = 'roundEnd';
export const PHASE_MATCH_END = 'matchEnd';

export const EVENT_HIT = 1;
export const EVENT_ROUND = 2;
export const EVENT_MATCH = 4;

const INTRO_FRAMES = 110;
const ROUND_END_FRAMES = 130;

/** A fresh match: Pyra (left) against Tempest (right). */
export function createWorld(random) {
  const world = {
    random,
    p1: createFighter('pyra', -1),
    p2: createFighter('tempest', 1),
    phase: PHASE_INTRO, phaseT: 0, round: 1,
    timer: ROUND_TIME, timerFrames: 0,
    frame: 0, hitstop: 0, shake: 0,
    projectiles: [], particles: [], floaters: [], log: [],
    roundWinner: null, matchWinner: null, endReason: '',
    announce: 'ROUND 1', announceT: 0,
  };
  return world;
}

export function resetWorld(world) {
  const fresh = createWorld(world.random);
  Object.assign(world, fresh);
}

function addLog(world, text) {
  world.log.push({ frame: world.frame, text });
  if (world.log.length > 6) world.log.shift();
}

function spawnSparks(world, x, y, color, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const a = world.random() * Math.PI * 2;
    const v = speed * (0.4 + world.random() * 0.8);
    world.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120,
      life: 14 + randomInt(world.random, 0, 14), maxLife: 28,
      size: 2 + world.random() * 4, color,
    });
  }
}

function spawnFloater(world, x, y, text, color) {
  world.floaters.push({ x, y, text, color, life: 50 });
}

/** Fire a special projectile from the attacker toward the foe. */
function fireProjectile(world, attacker) {
  const dir = attacker.facing;
  world.projectiles.push({
    x: attacker.x + dir * (attacker.def.width / 2 + 14), y: attacker.y - attacker.def.height * 0.55,
    vx: dir * 620, owner: attacker, damage: attacker.def.id === 'pyra' ? 14 : 17,
    color: attacker.def.specialColor, life: 200, radius: 16, active: true,
  });
  addLog(world, `${attacker.def.name} casts ${attacker.def.specialName}!`);
}

function resolveAttack(world, attacker, defender) {
  const move = attacker.move;
  if (!move || attacker.moveHitDone) return 0;
  // A special's damage travels on its projectile, never on the swing itself.
  if (move.projectile) return 0;
  if (attacker.moveT < move.startup || attacker.moveT >= move.startup + move.active) return 0;
  const dist = Math.abs(defender.x - attacker.x);
  const reach = move.reach + defender.def.width / 2;
  const verticalOk = Math.abs(defender.y - attacker.y) < 130 || move.key === 'jumpAtk';
  if (dist > reach || !verticalOk) return 0;
  attacker.moveHitDone = true;
  const result = applyHit(defender, attacker, move, world.frame);
  world.hitstop = move.hitstop;
  world.shake = move.knockdown ? 10 : 5;
  const hx = defender.x - Math.sign(defender.x - attacker.x) * defender.def.width * 0.3;
  const hy = defender.y - defender.def.height * 0.6;
  spawnSparks(world, hx, hy, result.blocked ? '#9fd8ff' : '#ffe066', result.blocked ? 6 : 16, result.blocked ? 160 : 380);
  spawnFloater(world, hx, hy - 24, result.blocked ? 'BLOCK' : `-${result.damage}`, result.blocked ? '#9fd8ff' : '#ffe066');
  if (!result.blocked && attacker.comboDealt >= 2) {
    spawnFloater(world, attacker.x, attacker.y - attacker.def.height - 30, `${attacker.comboDealt} HITS!`, '#ff7a2f');
    addLog(world, `${attacker.def.name} ${attacker.comboDealt}-hit combo · ${move.label}`);
  } else if (!result.blocked) {
    addLog(world, `${attacker.def.name} ${move.label} → ${result.damage} dmg (reach ${move.reach}px)`);
  } else {
    addLog(world, `${defender.def.name} BLOCKS ${move.label} · chip 1`);
  }
  return EVENT_HIT;
}

function resolveProjectiles(world) {
  let events = 0;
  for (const p of world.projectiles) {
    if (!p.active) continue;
    p.x += p.vx * STEP; p.life -= 1;
    if (p.life <= 0 || p.x < 40 || p.x > FIELD.width - 40) { p.active = false; continue; }
    if (world.random() < 0.4) {
      world.particles.push({ x: p.x, y: p.y + (world.random() - 0.5) * 20, vx: -p.vx * 0.05, vy: -40, life: 12, maxLife: 12, size: 3, color: p.color });
    }
    const defender = p.owner === world.p1 ? world.p2 : world.p1;
    if (defender.state === STATE_KO) continue;
    if (Math.abs(defender.x - p.x) < defender.def.width / 2 + p.radius && Math.abs(defender.y - p.y) < defender.def.height) {
      p.active = false;
      const result = applyHit(defender, p.owner, { damage: p.damage, knock: 220, meter: 10, label: p.owner.def.specialName, knockdown: false }, world.frame);
      world.hitstop = 5; world.shake = 7;
      spawnSparks(world, p.x, p.y, p.color, 18, 380);
      spawnFloater(world, p.x, p.y - 24, result.blocked ? 'BLOCK' : `-${result.damage}`, result.blocked ? '#9fd8ff' : '#ffe066');
      addLog(world, `${p.owner.def.specialName} hits ${defender.def.name} · ${result.damage} dmg`);
      events |= EVENT_HIT;
    }
  }
  world.projectiles = world.projectiles.filter((p) => p.active);
  return events;
}

function stepParticles(world) {
  for (const pt of world.particles) {
    pt.x += pt.vx * STEP; pt.y += pt.vy * STEP; pt.vy += 500 * STEP; pt.life -= 1;
  }
  world.particles = world.particles.filter((pt) => pt.life > 0);
  for (const fl of world.floaters) { fl.y -= 0.9; fl.life -= 1; }
  world.floaters = world.floaters.filter((fl) => fl.life > 0);
  // Ambient embers drifting up from the forge floor.
  if (world.frame % 9 === 0 && world.particles.length < 90) {
    world.particles.push({
      x: 80 + world.random() * (FIELD.width - 160), y: FIELD.groundY + 40,
      vx: (world.random() - 0.5) * 20, vy: -30 - world.random() * 50,
      life: 90, maxLife: 90, size: 1.5 + world.random() * 2, color: '#ff9a3d',
    });
  }
}

function startRound(world) {
  resetFighterForRound(world.p1, -1);
  resetFighterForRound(world.p2, 1);
  world.projectiles = []; world.floaters = [];
  world.timer = ROUND_TIME; world.timerFrames = 0;
  world.phase = PHASE_INTRO; world.phaseT = 0;
  world.roundWinner = null;
  world.announce = `ROUND ${world.round}`;
  world.announceT = 0;
  addLog(world, `— ROUND ${world.round} · first to ${ROUNDS_TO_WIN} rounds —`);
}

function endRound(world, winner, reason) {
  world.phase = PHASE_ROUND_END; world.phaseT = 0;
  world.roundWinner = winner; world.endReason = reason;
  if (winner) {
    winner.roundsWon += 1;
    winner.state = STATE_WIN; winner.stateT = 0;
    const loser = winner === world.p1 ? world.p2 : world.p1;
    if (reason === 'K.O.') { loser.state = STATE_KO; loser.stateT = 0; }
    world.announce = reason === 'K.O.' ? 'K.O.!' : reason === 'TIME UP' ? 'TIME UP!' : 'DOUBLE K.O.!';
    world.announceT = 0;
    addLog(world, `${world.announce} ${winner.def.name} takes round ${world.round}`);
  } else {
    world.announce = 'DOUBLE K.O.!';
    addLog(world, 'DOUBLE K.O. — no round awarded');
  }
  return EVENT_ROUND;
}

function endMatch(world) {
  world.phase = PHASE_MATCH_END; world.phaseT = 0;
  world.matchWinner = world.p1.roundsWon > world.p2.roundsWon ? world.p1 : world.p2;
  world.announce = `${world.matchWinner.def.name} WINS!`;
  world.announceT = 0;
  addLog(world, `MATCH: ${world.matchWinner.def.name} wins ${world.matchWinner.roundsWon}–${world.matchWinner === world.p1 ? world.p2.roundsWon : world.p1.roundsWon}`);
  return EVENT_MATCH;
}

/**
 * One fixed step. `in1`/`in2` are input objects {left,right,jump,block,jab,kick,sweep,
 * special,dash}; `decide` is called with the world when the match ends (unused by the sim).
 * Returns an event bitmask.
 */
export function stepWorld(world, in1, in2) {
  world.frame += 1;
  world.announceT += 1;
  if (world.hitstop > 0) { world.hitstop -= 1; stepParticles(world); return 0; }
  if (world.shake > 0) world.shake -= 0.5;
  let events = 0;
  if (world.phase === PHASE_INTRO) {
    world.phaseT += 1;
    if (world.phaseT === 55) world.announce = 'FIGHT!';
    if (world.phaseT >= INTRO_FRAMES) { world.phase = PHASE_FIGHT; world.phaseT = 0; }
    stepParticles(world);
    return 0;
  }
  if (world.phase === PHASE_ROUND_END) {
    world.phaseT += 1;
    stepParticles(world);
    if (world.phaseT >= ROUND_END_FRAMES) {
      if (world.p1.roundsWon >= ROUNDS_TO_WIN || world.p2.roundsWon >= ROUNDS_TO_WIN) events |= endMatch(world);
      else { world.round += 1; startRound(world); }
    }
    return events;
  }
  if (world.phase === PHASE_MATCH_END) { world.phaseT += 1; stepParticles(world); return 0; }

  // PHASE_FIGHT
  world.timerFrames += 1;
  if (world.timerFrames % 60 === 0 && world.timer > 0) world.timer -= 1;

  // Attacks requested this frame (before movement, so a jab comes out on time).
  for (const [f, input] of [[world.p1, in1], [world.p2, in2]]) {
    if (input.jab) tryAttack(f, 'jab', world.frame);
    else if (input.kick) tryAttack(f, 'kick', world.frame);
    else if (input.sweep) tryAttack(f, 'sweep', world.frame);
    else if (input.special) {
      const m = tryAttack(f, 'special', world.frame);
      if (m) fireProjectile(world, f);
    } else if (input.jumpAtk && !f.onGround) tryAttack(f, 'jumpAtk', world.frame);
  }
  stepFighter(world.p1, world.p2, in1, STEP);
  stepFighter(world.p2, world.p1, in2, STEP);
  events |= resolveAttack(world, world.p1, world.p2);
  events |= resolveAttack(world, world.p2, world.p1);
  events |= resolveProjectiles(world);
  stepParticles(world);

  const p1Dead = world.p1.hp <= 0;
  const p2Dead = world.p2.hp <= 0;
  if (p1Dead && p2Dead) events |= endRound(world, null, 'DOUBLE K.O.');
  else if (p1Dead) events |= endRound(world, world.p2, 'K.O.');
  else if (p2Dead) events |= endRound(world, world.p1, 'K.O.');
  else if (world.timer <= 0) {
    if (world.p1.hp === world.p2.hp) events |= endRound(world, null, 'TIME UP');
    else events |= endRound(world, world.p1.hp > world.p2.hp ? world.p1 : world.p2, 'TIME UP');
  }
  return events;
}
