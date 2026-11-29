// The renderer: one canvas, 1280x720 logical pixels, scaled to the window. It paints
// the forge arena, the two fighters (vector-drawn, distinct silhouettes), the HUD
// (health, timer, rounds, meter, combo), hit sparks, damage numbers, the audit strip
// and every screen: title, fight, pause, round end and the winner's decision panel.
import { FIELD, PALETTE, FONT, FONT_DISPLAY, MAX_HP, METER_MAX } from './config.js';
import { PHASE_INTRO, PHASE_FIGHT, PHASE_ROUND_END, PHASE_MATCH_END } from './world.js';
import { moveListText } from './moves.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function hpColor(hp) {
  return hp > 55 ? PALETTE.hpFull : hp > 25 ? PALETTE.hpMid : PALETTE.hpLow;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fit() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = FIELD.width * dpr;
    canvas.height = FIELD.height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  fit();
  window.addEventListener('resize', fit);

  function drawArena(world) {
    const g = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    g.addColorStop(0, PALETTE.skyTop); g.addColorStop(0.45, PALETTE.skyMid);
    g.addColorStop(0.72, PALETTE.skyLow); g.addColorStop(1, PALETTE.ground);
    ctx.fillStyle = g; ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Low sun over the forge.
    const sun = ctx.createRadialGradient(640, 520, 10, 640, 520, 150);
    sun.addColorStop(0, 'rgba(255,190,90,0.55)'); sun.addColorStop(1, 'rgba(255,120,60,0)');
    ctx.fillStyle = sun; ctx.fillRect(460, 340, 360, 360);
    ctx.fillStyle = '#e8b478';
    ctx.beginPath(); ctx.arc(640, 520, 46, 0, Math.PI * 2); ctx.fill();
    // Forge towers and chimneys.
    ctx.fillStyle = '#241428';
    const towers = [[60, 300, 90, 320], [180, 250, 70, 370], [1010, 270, 80, 350], [1120, 320, 90, 300]];
    for (const [x, y, w, h] of towers) ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#1a0e20';
    for (const [x, y, w, h] of towers) ctx.fillRect(x, y + h, w, FIELD.groundY - (y + h));
    // Chimney smoke (deterministic wobble from the frame).
    ctx.fillStyle = 'rgba(200,180,200,0.16)';
    for (let i = 0; i < 5; i += 1) {
      const sx = 215 + i * 6 + Math.sin((world.frame + i * 40) * 0.03) * 14;
      ctx.beginPath(); ctx.arc(sx, 210 - i * 22, 16 + i * 3, 0, Math.PI * 2); ctx.fill();
    }
    // Torches flanking the platform.
    for (const tx of [120, 1160]) {
      ctx.fillStyle = '#3a2a26'; ctx.fillRect(tx - 4, 520, 8, 92);
      const fl = 1 + Math.sin((world.frame + tx) * 0.22) * 0.25;
      const fg = ctx.createRadialGradient(tx, 508, 2, tx, 508, 34 * fl);
      fg.addColorStop(0, '#fff3b0'); fg.addColorStop(0.5, '#ff9a3d'); fg.addColorStop(1, 'rgba(255,80,20,0)');
      ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(tx, 508, 34 * fl, 0, Math.PI * 2); ctx.fill();
    }
    // Ground and platform.
    ctx.fillStyle = PALETTE.groundTop; ctx.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    ctx.fillStyle = PALETTE.platform; ctx.fillRect(70, FIELD.groundY - 6, FIELD.width - 140, 14);
    ctx.fillStyle = PALETTE.platformEdge; ctx.fillRect(70, FIELD.groundY - 8, FIELD.width - 140, 3);
    ctx.fillStyle = 'rgba(255,154,61,0.25)';
    for (let x = 90; x < FIELD.width - 90; x += 90) ctx.fillRect(x, FIELD.groundY + 18, 46, 3);
  }

  function drawHealthBar(f, x, y, w, flip) {
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; rr(ctx, x - 3, y - 3, w + 6, 30, 6); ctx.fill();
    ctx.fillStyle = '#2a0f14'; rr(ctx, x, y, w, 24, 4); ctx.fill();
    const frac = Math.max(0, f.hp / MAX_HP);
    const bw = w * frac;
    ctx.fillStyle = hpColor(f.hp);
    if (flip) { rr(ctx, x + w - bw, y, bw, 24, 4); ctx.fill(); }
    else { rr(ctx, x, y, bw, 24, 4); ctx.fill(); }
    // Ghost of damage taken this round (white trailing edge).
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    if (flip) ctx.fillRect(x + w - bw - 3, y, 3, 24); else ctx.fillRect(x + bw, y, 3, 24);
    // Meter under the health bar.
    ctx.fillStyle = '#10202a'; rr(ctx, x, y + 30, w, 10, 5); ctx.fill();
    ctx.fillStyle = PALETTE.meter; rr(ctx, flip ? x + w - w * (f.meter / METER_MAX) : x, y + 30, w * (f.meter / METER_MAX), 10, 5); ctx.fill();
    ctx.fillStyle = PALETTE.text; ctx.font = `700 13px ${FONT}`; ctx.textAlign = flip ? 'right' : 'left';
    ctx.fillText(f.meter >= 50 ? 'SPECIAL READY' : `METER ${Math.floor(f.meter)}`, flip ? x + w : x, y + 54);
    ctx.restore();
  }

  function drawFighterName(f, x, align) {
    ctx.textAlign = align;
    ctx.font = `900 26px ${FONT_DISPLAY}`;
    ctx.fillStyle = f.def.color;
    ctx.fillText(f.def.name, x, 58);
    ctx.font = `600 13px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(f.def.title, x, 78);
  }

  function drawRoundPips(f, x, align) {
    for (let i = 0; i < 2; i += 1) {
      ctx.beginPath();
      ctx.arc(x + (align === 'left' ? i * 26 : -i * 26), 160, 9, 0, Math.PI * 2);
      ctx.fillStyle = i < f.roundsWon ? '#ffd23e' : 'rgba(255,255,255,0.18)';
      ctx.fill();
      ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 2; ctx.stroke();
    }
  }

  function drawHud(world) {
    const { p1, p2 } = world;
    drawFighterName(p1, 40, 'left');
    drawFighterName(p2, FIELD.width - 40, 'right');
    drawHealthBar(p1, 40, 88, 480, false);
    drawHealthBar(p2, FIELD.width - 520, 88, 480, true);
    drawRoundPips(p1, 52, 'left');
    drawRoundPips(p2, FIELD.width - 52, 'right');
    // Timer hexagon.
    ctx.save();
    ctx.translate(640, 108);
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = (Math.PI / 3) * i - Math.PI / 6;
      const px = Math.cos(a) * 42, py = Math.sin(a) * 42;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = world.timer <= 10 ? '#ff2e2e' : '#160f1e';
    ctx.fill(); ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = PALETTE.timer; ctx.font = `900 34px ${FONT_DISPLAY}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(Math.max(0, world.timer)), 0, 2);
    ctx.restore();
    ctx.textBaseline = 'alphabetic';
    ctx.font = `700 13px ${FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = PALETTE.muted;
    if (world.phase !== PHASE_MATCH_END) ctx.fillText(`ROUND ${world.round} · FIRST TO 2`, 640, 168);
    // Combo badges.
    for (const [f, x, align] of [[p1, 40, 'left'], [p2, FIELD.width - 40, 'right']]) {
      if (f.comboDealt >= 2 && world.frame - f.lastHitAt < 45) {
        ctx.font = `900 30px ${FONT_DISPLAY}`; ctx.textAlign = align;
        ctx.fillStyle = '#ff7a2f';
        ctx.fillText(`${f.comboDealt} HITS`, x, 210);
      }
    }
  }

  function drawAuditStrip(world) {
    ctx.fillStyle = 'rgba(10,6,14,0.82)';
    ctx.fillRect(0, FIELD.height - 64, FIELD.width, 64);
    ctx.fillStyle = PALETTE.platformEdge; ctx.fillRect(0, FIELD.height - 64, FIELD.width, 2);
    ctx.font = `600 14px ${FONT}`; ctx.textAlign = 'left'; ctx.fillStyle = PALETTE.muted;
    ctx.fillText('AUDIT', 16, FIELD.height - 28);
    const lines = world.log.slice(-2);
    lines.forEach((entry, i) => {
      ctx.fillStyle = i === lines.length - 1 ? PALETTE.text : PALETTE.muted;
      ctx.fillText(entry.text, 90, FIELD.height - 44 + i * 18);
    });
    ctx.font = `600 13px ${FONT}`; ctx.fillStyle = PALETTE.muted; ctx.textAlign = 'right';
    ctx.fillText('P1 A/D · W jump · F/G/H attacks · J special  |  P2 arrows · 1/2/3/0', FIELD.width - 16, FIELD.height - 28);
    ctx.textAlign = 'left';
  }

  // ---- fighters ----
  function pose(f) {
    // Returns {lean, crouch, arm, leg} multipliers from state and move progress.
    const p = { lean: 0, crouch: 0, arm: 0, leg: 0, air: 0 };
    if (f.state === 'walk') { p.lean = 0.12 * f.facing; p.leg = Math.sin(f.stateT * 0.5) * 10; }
    if (f.state === 'jump') p.air = 1;
    if (f.state === 'hit') p.lean = -0.25 * f.facing;
    if (f.state === 'block') { p.crouch = 10; p.arm = 1; }
    if (f.state === 'down' || f.state === 'ko') p.crouch = 999;
    if (f.state === 'attack' && f.move) {
      const m = f.move;
      const prog = f.moveT / (m.startup + m.active + m.recovery);
      const active = f.moveT >= m.startup && f.moveT < m.startup + m.active;
      p.arm = active ? 1 : 0.5 + prog * 0.5;
      p.leg = m.key === 'kick' || m.key === 'sweep' ? (active ? 1 : 0.6) : 0;
      p.lean = (active ? 0.3 : 0.12) * f.facing;
      if (m.key === 'sweep') p.crouch = 26;
    }
    return p;
  }

  function drawPyra(f, frame) {
    const p = pose(f);
    const x = f.x, ground = f.y;
    const bob = f.state === 'idle' ? Math.sin(frame * 0.08) * 2 : 0;
    const flash = f.state === 'hit' && f.stateT < 6;
    ctx.save();
    ctx.translate(x, ground + bob);
    ctx.scale(f.facing * 1.2, 1.2);
    if (p.crouch === 999) { ctx.rotate(-Math.PI / 2 * 0.94); ctx.translate(-10, 26); }
    else ctx.translate(0, -p.crouch * 0.4);
    ctx.rotate(p.lean * 0.4);
    const body = flash ? '#ffffff' : f.def.color;
    const dark = flash ? '#ffe9c9' : f.def.dark;
    const light = flash ? '#ffffff' : f.def.light;
    // Tail: big, curved, flame-tipped.
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(-18, -78); ctx.quadraticCurveTo(-78, -110, -66, -46);
    ctx.quadraticCurveTo(-52, -66, -26, -58); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath(); ctx.moveTo(-66, -46); ctx.quadraticCurveTo(-72, -72, -58, -82); ctx.quadraticCurveTo(-48, -62, -44, -50); ctx.closePath(); ctx.fill();
    // Legs.
    ctx.strokeStyle = dark; ctx.lineWidth = 11; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-12, -46); ctx.lineTo(-16 + p.leg * 0.4, 0); ctx.moveTo(10, -46); ctx.lineTo(14 - p.leg, 0); ctx.stroke();
    // Body.
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.ellipse(0, -72, 26, 40, 0.08, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = light;
    ctx.beginPath(); ctx.ellipse(10, -66, 14, 26, 0.08, 0, Math.PI * 2); ctx.fill();
    // Attack arm / paw.
    const reach = p.arm * (f.move && f.move.key === 'kick' ? 0 : 46);
    ctx.strokeStyle = body; ctx.lineWidth = 12;
    ctx.beginPath(); ctx.moveTo(8, -92); ctx.lineTo(18 + reach, -88 - p.arm * 6); ctx.stroke();
    ctx.fillStyle = light; ctx.beginPath(); ctx.arc(20 + reach, -88 - p.arm * 6, 9, 0, Math.PI * 2); ctx.fill();
    if (f.move && f.move.key === 'special' && f.state === 'attack') {
      const glow = ctx.createRadialGradient(30 + reach, -88, 2, 30 + reach, -88, 34);
      glow.addColorStop(0, '#fff3b0'); glow.addColorStop(1, 'rgba(255,122,47,0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(30 + reach, -88, 34, 0, Math.PI * 2); ctx.fill();
    }
    // Head + ears.
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.arc(14, -128, 22, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, -140); ctx.lineTo(2, -168); ctx.lineTo(16, -146); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(18, -144); ctx.lineTo(28, -168); ctx.lineTo(34, -142); ctx.closePath(); ctx.fill();
    ctx.fillStyle = light;
    ctx.beginPath(); ctx.moveTo(5, -143); ctx.lineTo(6, -158); ctx.lineTo(13, -145); ctx.closePath(); ctx.fill();
    // Snout + eye.
    ctx.fillStyle = light;
    ctx.beginPath(); ctx.ellipse(32, -122, 11, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1a0e14'; ctx.beginPath(); ctx.arc(34, -124, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1a0e14'; ctx.beginPath(); ctx.arc(20, -132, 4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // Block shield.
    if (f.state === 'block' || (f.state === 'hit' && f.blocking)) {
      ctx.save(); ctx.translate(x + f.facing * 46, ground - 70);
      ctx.strokeStyle = 'rgba(159,216,255,0.9)'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(0, 0, 52, -Math.PI / 2.4, Math.PI / 2.4); ctx.stroke();
      ctx.restore();
    }
  }

  function drawTempest(f, frame) {
    const p = pose(f);
    const x = f.x, ground = f.y;
    const bob = f.state === 'idle' ? Math.sin(frame * 0.06 + 2) * 2 : 0;
    const flash = f.state === 'hit' && f.stateT < 6;
    ctx.save();
    ctx.translate(x, ground + bob);
    ctx.scale(f.facing * 1.2, 1.2);
    if (p.crouch === 999) { ctx.rotate(-Math.PI / 2 * 0.94); ctx.translate(-6, 30); }
    else ctx.translate(0, -p.crouch * 0.4);
    ctx.rotate(p.lean * 0.3);
    const body = flash ? '#ffffff' : f.def.color;
    const dark = flash ? '#d8fff4' : f.def.dark;
    const light = flash ? '#ffffff' : f.def.light;
    // Legs.
    ctx.strokeStyle = dark; ctx.lineWidth = 8; ctx.lineCap = 'round';
    for (const lx of [-34, -12, 12, 34]) {
      ctx.beginPath(); ctx.moveTo(lx, -18); ctx.lineTo(lx + (lx < 0 ? -8 : 8) + p.leg * 0.3, 0); ctx.stroke();
    }
    // Shell dome.
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.ellipse(0, -52, 52, 42, 0, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = dark;
    ctx.beginPath(); ctx.ellipse(0, -52, 52, 42, 0, 0, Math.PI); ctx.closePath(); ctx.fill();
    ctx.fillStyle = light;
    ctx.beginPath(); ctx.ellipse(0, -78, 34, 12, 0, 0, Math.PI * 2); ctx.fill();
    // Eye stalks.
    ctx.strokeStyle = body; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(-14, -88); ctx.lineTo(-20, -120); ctx.moveTo(14, -88); ctx.lineTo(20, -120); ctx.stroke();
    ctx.fillStyle = '#fff6e8';
    ctx.beginPath(); ctx.arc(-20, -122, 8, 0, Math.PI * 2); ctx.arc(20, -122, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1a0e14';
    ctx.beginPath(); ctx.arc(-18, -122, 3.5, 0, Math.PI * 2); ctx.arc(22, -122, 3.5, 0, Math.PI * 2); ctx.fill();
    // Claws: the big one extends on attack.
    const ext = p.arm * 52;
    ctx.fillStyle = dark;
    ctx.beginPath(); ctx.arc(54 + ext, -62, 24, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(70 + ext, -80); ctx.lineTo(94 + ext, -72); ctx.lineTo(72 + ext, -58); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(70 + ext, -48); ctx.lineTo(94 + ext, -56); ctx.lineTo(72 + ext, -42); ctx.closePath(); ctx.fill();
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.arc(-52, -58, 14, 0, Math.PI * 2); ctx.fill();
    if (f.move && f.move.key === 'special' && f.state === 'attack') {
      const glow = ctx.createRadialGradient(60 + ext, -62, 2, 60 + ext, -62, 36);
      glow.addColorStop(0, '#dff6ff'); glow.addColorStop(1, 'rgba(79,216,255,0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(60 + ext, -62, 36, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    if (f.state === 'block' || (f.state === 'hit' && f.blocking)) {
      ctx.save(); ctx.translate(x + f.facing * 56, ground - 60);
      ctx.strokeStyle = 'rgba(159,216,255,0.9)'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(0, 0, 52, -Math.PI / 2.4, Math.PI / 2.4); ctx.stroke();
      ctx.restore();
    }
  }

  function drawProjectiles(world) {
    for (const p of world.projectiles) {
      const g = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, 30);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.4, p.color); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(p.x, p.y, 30, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff6e8';
      ctx.beginPath(); ctx.arc(p.x, p.y, 9, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawParticles(world) {
    for (const pt of world.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'center';
    for (const fl of world.floaters) {
      ctx.globalAlpha = Math.min(1, fl.life / 25);
      ctx.font = `900 ${fl.text.includes('HITS') ? 30 : 24}px ${FONT_DISPLAY}`;
      ctx.fillStyle = fl.color;
      ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.lineWidth = 4;
      ctx.strokeText(fl.text, fl.x, fl.y);
      ctx.fillText(fl.text, fl.x, fl.y);
    }
    ctx.globalAlpha = 1;
  }

  function drawAnnounce(world) {
    if (world.announceT > 150) return;
    const scale = world.announceT < 12 ? 0.7 + world.announceT * 0.03 : 1;
    ctx.save();
    ctx.translate(640, 300); ctx.scale(scale, scale);
    ctx.font = `900 84px ${FONT_DISPLAY}`; ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.lineWidth = 10;
    ctx.strokeText(world.announce, 0, 0);
    ctx.fillStyle = world.announce.includes('K.O.') ? PALETTE.ko : '#ffd23e';
    ctx.fillText(world.announce, 0, 0);
    ctx.restore();
    if (world.phase === PHASE_INTRO && world.announceT < 55) {
      ctx.font = `700 20px ${FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = PALETTE.text;
      ctx.fillText('First to 2 rounds · 60 seconds · Special costs 50 meter', 640, 350);
    }
  }

  function drawTitle(world) {
    drawArena(world);
    // Posed fighters flanking the title.
    const ghost1 = { ...world.p1, state: 'idle', stateT: 0, x: 300, y: FIELD.groundY, facing: 1, move: null };
    const ghost2 = { ...world.p2, state: 'idle', stateT: 0, x: 980, y: FIELD.groundY, facing: -1, move: null };
    drawPyra(ghost1, world.frame);
    drawTempest(ghost2, world.frame);
    ctx.fillStyle = 'rgba(10,6,14,0.32)'; ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Scrim so the mode and control lines read over the bright sun.
    ctx.fillStyle = 'rgba(10,6,14,0.5)'; ctx.fillRect(0, 428, FIELD.width, 168);
    ctx.textAlign = 'center';
    ctx.font = `900 96px ${FONT_DISPLAY}`;
    ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.lineWidth = 12;
    ctx.strokeText('EMBER CLASH', 640, 170);
    const grad = ctx.createLinearGradient(0, 90, 0, 175);
    grad.addColorStop(0, '#ffd23e'); grad.addColorStop(1, '#ff7a2f');
    ctx.fillStyle = grad; ctx.fillText('EMBER CLASH', 640, 170);
    ctx.font = `700 30px ${FONT}`; ctx.fillStyle = PALETTE.text;
    ctx.fillText('ĐẤU TRƯỜNG LỬA & SÓNG  ·  TWO-PLAYER FIGHTING', 640, 214);
    // VS panel.
    ctx.fillStyle = 'rgba(22,15,30,0.92)';
    rr(ctx, 340, 244, 600, 168, 14); ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 3; rr(ctx, 340, 244, 600, 168, 14); ctx.stroke();
    ctx.textAlign = 'left'; ctx.font = `900 32px ${FONT_DISPLAY}`;
    ctx.fillStyle = '#ff7a2f'; ctx.fillText('PYRA', 372, 292);
    ctx.fillStyle = '#2fb8a6'; ctx.fillText('TEMPEST', 372, 352);
    ctx.font = `600 17px ${FONT}`; ctx.fillStyle = PALETTE.muted;
    ctx.fillText('EMBER FOX — fast jab, flame bolt', 372, 318);
    ctx.fillText('TIDE CRAB — long claws, heavy tide', 372, 378);
    ctx.textAlign = 'center'; ctx.font = `900 44px ${FONT_DISPLAY}`; ctx.fillStyle = '#ffd23e';
    ctx.fillText('VS', 872, 322);
    ctx.font = `700 18px ${FONT}`; ctx.fillStyle = PALETTE.text;
    ctx.fillText('Best of 3 · 60s rounds · First to 2', 640, 398);
    // Mode + controls.
    ctx.font = `700 22px ${FONT}`; ctx.fillStyle = '#ffd23e';
    ctx.fillText('[1] TWO PLAYERS    [2] VS CPU — TEMPEST', 640, 452);
    ctx.font = `600 17px ${FONT}`; ctx.fillStyle = PALETTE.muted;
    ctx.fillText('P1: A/D move · W jump · S block · F jab · G kick · H sweep · J special (50 meter)', 640, 486);
    ctx.fillText('P2: ←/→ move · ↑ jump · ↓ block · 1 jab · 2 kick · 3 sweep · 0 special  ·  Mouse: click to start', 640, 512);
    ctx.font = `600 15px ${FONT}`; ctx.fillStyle = PALETTE.text;
    ctx.fillText('JAB 6 dmg · KICK 10 · SWEEP 13 + knockdown · SPECIAL 15 (projectile, full screen)', 640, 548);
    ctx.fillStyle = '#ff7a2f';
    ctx.fillText('An original game — no commercial characters, art or music.', 640, 582);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(10,6,14,0.72)'; ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center'; ctx.font = `900 64px ${FONT_DISPLAY}`; ctx.fillStyle = PALETTE.text;
    ctx.fillText('PAUSED', 640, 330);
    ctx.font = `600 20px ${FONT}`; ctx.fillStyle = PALETTE.muted;
    ctx.fillText('P or Esc to resume · R rematch · Q quit to title', 640, 372);
  }

  function drawMatchEnd(world) {
    const w = world.matchWinner;
    const loser = w === world.p1 ? world.p2 : world.p1;
    ctx.fillStyle = 'rgba(10,6,14,0.55)'; ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.font = `900 76px ${FONT_DISPLAY}`;
    ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.lineWidth = 10;
    ctx.strokeText(`${w.def.name} WINS!`, 640, 210);
    ctx.fillStyle = w.def.color; ctx.fillText(`${w.def.name} WINS!`, 640, 210);
    ctx.font = `700 24px ${FONT}`; ctx.fillStyle = PALETTE.text;
    ctx.fillText(`${w.roundsWon} – ${loser.roundsWon}  ·  ${w.def.title} takes the forge`, 640, 252);
    // Decision panel: real choices with real costs.
    ctx.fillStyle = 'rgba(22,15,30,0.94)';
    rr(ctx, 320, 300, 640, 210, 14); ctx.fill();
    ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 3; rr(ctx, 320, 300, 640, 210, 14); ctx.stroke();
    ctx.font = `900 24px ${FONT_DISPLAY}`; ctx.fillStyle = '#ffd23e';
    ctx.fillText('WHAT NEXT?', 640, 340);
    ctx.font = `700 20px ${FONT}`; ctx.fillStyle = PALETTE.text; ctx.textAlign = 'left';
    ctx.fillText('[R]  REMATCH — same fighters, meter resets to 0', 360, 380);
    ctx.fillText('[N]  NEW MATCH — swap sides, fresh bracket', 360, 412);
    ctx.fillText('[Q]  QUIT TO TITLE — keep your best result', 360, 444);
    ctx.font = `600 16px ${FONT}`; ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Rematch is free but you lose the meter you built. Choose wisely.', 360, 478);
    ctx.textAlign = 'center'; ctx.font = `600 15px ${FONT}`; ctx.fillStyle = PALETTE.muted;
    ctx.fillText('P1 dealt the most damage with ' + (w.comboDealt >= 3 ? `a ${w.comboDealt}-hit combo` : 'steady pokes') + ' · ' + w.def.specialName + ' decided the final round', 640, 560);
  }

  function draw(world, screen, best) {
    ctx.save();
    if (world.shake > 0.5) {
      const s = world.shake;
      ctx.translate(Math.sin(world.frame * 1.7) * s, Math.cos(world.frame * 1.3) * s * 0.6);
    }
    if (screen === SCREEN_TITLE) { drawTitle(world); ctx.restore(); return; }
    drawArena(world);
    drawHud(world);
    drawProjectiles(world);
    drawPyra(world.p1, world.frame);
    drawTempest(world.p2, world.frame);
    drawParticles(world);
    // The winner panel speaks for itself once the match is over.
    if (world.phase !== PHASE_MATCH_END) drawAnnounce(world);
    if (world.phase === PHASE_MATCH_END) drawMatchEnd(world);
    if (screen === SCREEN_PAUSED) drawPaused();
    drawAuditStrip(world);
    ctx.restore();
  }

  return { draw };
}
