// The screenshot scenes behind ?shot=start|play|clash|end. Each one plays the real
// rules forward from a fresh world, steered by the CPU brains, so the frame is what a
// real match looks like and the same seed always gives the same frame. The play and
// clash scenes step until the moment they promise (a hit landing, a projectile in
// flight) instead of a blind fixed time.
import { createBrain, brainInput, passiveInput, blankInput } from './ai.js';
import { EVENT_HIT, PHASE_MATCH_END } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** Step the world with both CPU brains until `stop(world, events)` is true or the limit passes. */
function playUntil(world, stepWorld, brain1, brain2, stop, limitFrames) {
  for (let i = 0; i < limitFrames; i += 1) {
    const in1 = brainInput(brain1, world.p1, world.p2, world);
    const in2 = brainInput(brain2, world.p2, world.p1, world);
    const events = stepWorld(world, in1, in2);
    if (stop(world, events)) return true;
  }
  return false;
}

/**
 * Stage the named scene on a fresh `world` and return the screen to draw.
 * `stepWorld` is passed in to avoid a circular import with world.js.
 */
export function stageShot(name, world, stepWorld) {
  const random = world.random;
  if (name === 'start') {
    // Idle attract: run the intro so torches, embers and the fighters are alive.
    for (let i = 0; i < 300; i += 1) stepWorld(world, blankInput(), blankInput());
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'clash') {
    // Stage the special in round 1 on purpose: Pyra walks into range, charges a full
    // meter, and casts EMBER BOLT while Tempest closes in — the frame freezes with
    // the fireball mid-flight between the two fighters.
    const b2 = createBrain(random, 0.85);
    for (let i = 0; i < 60 * 75; i += 1) {
      // Full meter from the intro so the cast happens in round 1, before Tempest
      // can grind Pyra down (she does not fight back in this staging).
      if (world.phase !== 'fight') { world.p1.meter = 100; stepWorld(world, blankInput(), blankInput()); continue; }
      const dist = Math.abs(world.p2.x - world.p1.x);
      const in2 = brainInput(b2, world.p2, world.p1, world);
      let in1 = blankInput();
      if (world.p1.meter >= 50 && dist < 420) in1 = { ...blankInput(), special: true };
      else if (dist > 300) in1 = { ...blankInput(), right: true, dash: dist > 480 };
      else if (world.random() < 0.5) in1 = { ...blankInput(), jab: true };
      stepWorld(world, in1, in2);
      const p = world.projectiles[0];
      if (p && Math.abs(p.x - world.p2.x) < 300) break;
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'end') {
    const b1 = createBrain(random, 0.95);
    // Tempest plays passive so the match reaches a K.O. in reasonable time.
    for (let i = 0; i < 60 * 600; i += 1) {
      const in1 = brainInput(b1, world.p1, world.p2, world);
      const in2 = passiveInput(world.p2, world.p1);
      stepWorld(world, in1, in2);
      if (world.phase === PHASE_MATCH_END && world.phaseT > 40) break;
    }
    return { screen: SCREEN_OVER, best: 0 };
  }
  // play: step until a solid hit lands after the opening, then hold a few frames
  // so the spark and the damage number read.
  const b1 = createBrain(random, 0.85);
  const b2 = createBrain(random, 0.85);
  playUntil(world, stepWorld, b1, b2, (w, events) => (events & EVENT_HIT) !== 0 && w.frame > 60 * 6, 60 * 90);
  for (let i = 0; i < 3; i += 1) stepWorld(world, blankInput(), blankInput());
  return { screen: SCREEN_PLAY, best: 0 };
}
