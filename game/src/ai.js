// The CPU brain: reads the world, decides one input a frame. It approaches when far,
// picks a move by reach when close, blocks sometimes after taking a hit, jumps over
// sweeps now and then, and fires its special the moment the meter is full at mid-range.
// `skill` 0..1 scales aggression and reaction speed; the shot scenes use a passive
// pilot for one side so the end scene reaches a K.O.
import { SPECIAL_COST } from './config.js';
import { randomPick } from './random.js';

export function blankInput() {
  return { left: false, right: false, jump: false, block: false, jab: false, kick: false, sweep: false, special: false, dash: false, jumpAtk: false };
}

/** A brain that remembers what it was doing so it does not jitter every frame. */
export function createBrain(random, skill) {
  return { random, skill, plan: 'approach', planT: 0, blockUntil: -1 };
}

function toward(me, foe) { return foe.x > me.x ? 'right' : 'left'; }

export function brainInput(brain, me, foe, world) {
  const input = blankInput();
  const r = brain.random;
  const dist = Math.abs(foe.x - me.x);
  const dir = toward(me, foe);
  brain.planT -= 1;
  if (brain.planT <= 0) {
    // Re-plan every 12–30 frames; a better brain plans less often.
    brain.planT = Math.round(30 - brain.skill * 18 + r() * 12);
    if (dist > 340) brain.plan = 'approach';
    else if (dist > 150) brain.plan = r() < 0.5 ? 'approach' : 'poke';
    else brain.plan = randomPick(r, ['jab', 'jab', 'kick', 'sweep', 'block', 'retreat']);
    if (me.meter >= SPECIAL_COST && dist > 200 && dist < 520 && r() < 0.75) brain.plan = 'special';
    if (foe.move && foe.move.key === 'sweep' && r() < 0.35) brain.plan = 'jump';
  }
  // Block for a beat after being hit hard, sometimes.
  if (me.state === 'hit' && r() < 0.4 * brain.skill) brain.blockUntil = world.frame + 14;
  if (world.frame < brain.blockUntil) { input.block = true; return input; }

  if (brain.plan === 'approach') {
    input[dir] = true;
    if (dist > 420 && r() < 0.3) input.dash = true;
    if (dist < 200 && r() < 0.25) input.jab = true;
  } else if (brain.plan === 'poke') {
    input[dir] = true;
    if (dist < 150) input.kick = true;
    else if (dist < 210 && r() < 0.3) input.sweep = true;
  } else if (brain.plan === 'jab') input.jab = true;
  else if (brain.plan === 'kick') input.kick = true;
  else if (brain.plan === 'sweep') input.sweep = true;
  else if (brain.plan === 'special') {
    if (me.meter >= SPECIAL_COST) input.special = true;
    else { input[dir] = true; }
  } else if (brain.plan === 'block') input.block = true;
  else if (brain.plan === 'retreat') input[dir === 'right' ? 'left' : 'right'] = true;
  else if (brain.plan === 'jump') {
    input.jump = true;
    if (!me.onGround && r() < 0.5) input.jumpAtk = true;
  }
  return input;
}

/** A passive pilot: walks in, never blocks, rarely attacks — used to stage the end scene. */
export function passiveInput(me, foe) {
  const input = blankInput();
  if (Math.abs(foe.x - me.x) > 130) input[foe.x > me.x ? 'right' : 'left'] = true;
  return input;
}
