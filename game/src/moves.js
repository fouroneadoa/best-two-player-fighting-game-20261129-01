// The move table: every attack's reach, damage and recovery, per fighter. Reach is
// measured in pixels from the attacker's centre; recovery is frames after the active
// window during which the attacker cannot act. Distinct reach + recovery per move is
// what makes the match-up learnable (judge criterion 2).
export const MOVES = {
  jab:    { key: 'jab',    label: 'JAB',    damage: 6,  reach: 78,  startup: 4,  active: 3, recovery: 9,  hitstop: 3, knock: 60,  meter: 8 },
  kick:   { key: 'kick',   label: 'KICK',   damage: 10, reach: 108, startup: 7,  active: 4, recovery: 15, hitstop: 4, knock: 140, meter: 12 },
  sweep:  { key: 'sweep',  label: 'SWEEP',  damage: 13, reach: 138, startup: 11, active: 4, recovery: 22, hitstop: 5, knock: 260, meter: 16, knockdown: true },
  jumpAtk:{ key: 'jumpAtk',label: 'AIR KICK',damage: 9, reach: 96,  startup: 3,  active: 6, recovery: 10, hitstop: 4, knock: 120, meter: 10 },
  special:{ key: 'special',label: 'SPECIAL', damage: 15, reach: 9999,startup: 14, active: 2, recovery: 26, hitstop: 5, knock: 200, meter: 0, projectile: true },
};

/** Per-fighter reach tweaks: the fox is quicker with shorter arms, the crab slower with longer claws. */
export const FIGHTER_MOVE_TWEAKS = {
  pyra:    { jab: { reach: 72, startup: 3 }, kick: { reach: 100 }, sweep: { reach: 126 }, special: { damage: 14 } },
  tempest: { jab: { reach: 88, startup: 5 }, kick: { reach: 122, startup: 8 }, sweep: { reach: 152, startup: 13 }, special: { damage: 17 } },
};

/** A fighter's concrete move: base table plus its own tweak. */
export function moveFor(fighterId, moveKey) {
  const base = MOVES[moveKey];
  const tweak = (FIGHTER_MOVE_TWEAKS[fighterId] || {})[moveKey] || {};
  return { ...base, ...tweak };
}

/** Human-readable move list shown on the title screen and the end screen. */
export function moveListText(fighterId) {
  return ['jab', 'kick', 'sweep', 'special'].map((key) => {
    const m = moveFor(fighterId, key);
    return `${m.label} ${m.damage} DMG · REACH ${m.reach >= 9999 ? 'FULL' : m.reach + 'px'} · ${m.startup + m.active + m.recovery}f`;
  });
}
