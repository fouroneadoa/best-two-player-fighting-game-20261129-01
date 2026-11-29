// One fighter: position, facing, health, meter and the state machine that turns an
// input into a move. A fighter is idle, walking, jumping, attacking, blocking, hit or
// down; every state lasts a counted number of frames, so the simulation is exact.
import { FIGHTERS, FIELD, MAX_HP, METER_MAX, SPECIAL_COST } from './config.js';
import { moveFor } from './moves.js';

export const STATE_IDLE = 'idle';
export const STATE_WALK = 'walk';
export const STATE_JUMP = 'jump';
export const STATE_ATTACK = 'attack';
export const STATE_BLOCK = 'block';
export const STATE_HIT = 'hit';
export const STATE_DOWN = 'down';
export const STATE_KO = 'ko';
export const STATE_WIN = 'win';

const GRAVITY = 2600;

/** A fresh fighter standing on its mark. `side` is -1 (left, faces right) or 1. */
export function createFighter(fighterId, side) {
  const def = FIGHTERS[fighterId];
  return {
    id: fighterId, def,
    x: side < 0 ? 340 : FIELD.width - 340,
    y: FIELD.groundY, vx: 0, vy: 0,
    facing: side < 0 ? 1 : -1,
    state: STATE_IDLE, stateT: 0,
    hp: MAX_HP, meter: 0, roundsWon: 0,
    move: null, moveT: 0, moveHitDone: false,
    blocking: false, onGround: true,
    comboTaken: 0, comboDealt: 0, lastHitAt: -999,
  };
}

export function resetFighterForRound(f, side) {
  f.x = side < 0 ? 340 : FIELD.width - 340;
  f.y = FIELD.groundY; f.vx = 0; f.vy = 0;
  f.facing = side < 0 ? 1 : -1;
  f.state = STATE_IDLE; f.stateT = 0;
  f.hp = MAX_HP; f.meter = Math.min(f.meter, 50);
  f.move = null; f.moveT = 0; f.moveHitDone = false;
  f.blocking = false; f.onGround = true;
  f.comboTaken = 0; f.comboDealt = 0;
}

/** Start an attack if the fighter is free to act; returns the move or null. */
export function tryAttack(f, moveKey, nowFrame) {
  if (f.state === STATE_JUMP) {
    if (moveKey !== 'jumpAtk') return null;
  } else if (f.state !== STATE_IDLE && f.state !== STATE_WALK) return null;
  if (moveKey === 'special' && f.meter < SPECIAL_COST) return null;
  if (moveKey === 'special') f.meter -= SPECIAL_COST;
  const move = moveFor(f.id, moveKey);
  f.move = move; f.moveT = 0; f.moveHitDone = false;
  f.state = STATE_ATTACK; f.stateT = 0;
  f.vx = 0;
  return move;
}

/** Apply a hit: damage, knockback, meter for both sides, combo counting. */
export function applyHit(defender, attacker, move, nowFrame) {
  const blocked = defender.blocking && defender.onGround && defender.state !== STATE_HIT && defender.state !== STATE_DOWN;
  const damage = blocked ? 1 : move.damage;
  defender.hp = Math.max(0, defender.hp - damage);
  defender.meter = Math.min(METER_MAX, defender.meter + (blocked ? 4 : 6));
  attacker.meter = Math.min(METER_MAX, attacker.meter + move.meter);
  const dir = Math.sign(defender.x - attacker.x) || 1;
  if (blocked) {
    defender.state = STATE_BLOCK; defender.stateT = 0;
    defender.vx = dir * 60;
  } else {
    defender.state = move.knockdown ? STATE_DOWN : STATE_HIT;
    defender.stateT = 0;
    defender.vx = dir * move.knock;
    if (!defender.onGround) defender.vy = -220;
    if (nowFrame - defender.lastHitAt <= 45) defender.comboTaken += 1;
    else defender.comboTaken = 1;
    defender.lastHitAt = nowFrame;
    if (nowFrame - attacker.lastHitAt <= 45) attacker.comboDealt += 1;
    else attacker.comboDealt = 1;
    attacker.lastHitAt = nowFrame;
  }
  return { blocked, damage };
}

/** One fixed step of a fighter: movement, gravity, state timers, facing. */
export function stepFighter(f, foe, input, dt) {
  f.stateT += 1;
  if (f.move) f.moveT += 1;
  const busy = f.state === STATE_ATTACK || f.state === STATE_HIT || f.state === STATE_DOWN || f.state === STATE_KO;
  f.blocking = false;
  if (!busy && f.onGround) {
    f.facing = foe.x >= f.x ? 1 : -1;
    if (input.block) { f.state = STATE_BLOCK; f.blocking = true; f.vx = 0; }
    else if (input.left || input.right) {
      const dir = input.left ? -1 : 1;
      f.state = STATE_WALK;
      f.vx = dir * f.def.speed * (input.dash ? 1.7 : 1);
      if (input.dash) f.meter = Math.min(METER_MAX, f.meter + 0.15);
    } else if (f.state !== STATE_JUMP) f.state = STATE_IDLE;
    if (input.jump && f.onGround) {
      f.vy = -f.def.jumpV; f.onGround = false; f.state = STATE_JUMP;
      f.vx = (input.left ? -1 : input.right ? 1 : 0) * f.def.speed * 0.8;
    }
  }
  if (f.state === STATE_ATTACK && f.move) {
    const total = f.move.startup + f.move.active + f.move.recovery;
    if (f.moveT >= total) { f.move = null; f.state = f.onGround ? STATE_IDLE : STATE_JUMP; f.stateT = 0; }
  } else if (f.state === STATE_HIT && f.stateT >= 14) { f.state = STATE_IDLE; f.stateT = 0; }
  else if (f.state === STATE_BLOCK && f.stateT >= 10 && !input.block) { f.state = STATE_IDLE; f.stateT = 0; }
  else if (f.state === STATE_DOWN && f.stateT >= 42) { f.state = STATE_IDLE; f.stateT = 0; }
  // Physics.
  if (!f.onGround) {
    f.vy += GRAVITY * dt;
    f.y += f.vy * dt;
    if (f.y >= FIELD.groundY) { f.y = FIELD.groundY; f.vy = 0; f.onGround = true; if (f.state === STATE_JUMP) { f.state = STATE_IDLE; f.stateT = 0; } }
  }
  f.x += f.vx * dt;
  const half = f.def.width / 2;
  f.x = Math.max(70 + half, Math.min(FIELD.width - 70 - half, f.x));
  if (f.state === STATE_HIT || f.state === STATE_DOWN) f.vx *= 0.86;
  else if (f.state !== STATE_WALK && f.onGround) f.vx *= 0.7;
  // Push apart so fighters never overlap.
  const gap = (f.def.width + foe.def.width) / 2 - 6;
  const dx = foe.x - f.x;
  if (Math.abs(dx) < gap && Math.abs(f.y - foe.y) < 120) {
    const push = (gap - Math.abs(dx)) / 2;
    f.x -= Math.sign(dx || 1) * push;
  }
}
