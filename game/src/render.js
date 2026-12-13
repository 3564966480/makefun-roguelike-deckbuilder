// Emberfall Descent — all drawing. The whole game is vector shapes on one
// canvas: layered volcano silhouettes, a hooded hero, eight kinds of enemy,
// and cards whose art windows are small procedural motifs. No image files,
// no fonts to load — system serif/sans stacks only.
//
// render() also publishes the current hit-geometry on G.ui (buttons, hand
// cards, map nodes, enemies, reward cards) so main.js can hit-test clicks
// against exactly what was drawn last frame.

import { CARDS, RELICS } from './data.js';

export const W = 1280;
export const H = 720;

const PAL = {
  ink: '#f3e9d2',
  dim: '#b8a888',
  faint: '#7d7264',
  ember: '#ff8a3d',
  emberHot: '#ffc46b',
  blood: '#e5484d',
  teal: '#3fd0c9',
  violet: '#9b7bff',
  gold: '#f5c451',
  panel: 'rgba(24,18,32,0.88)',
  panelEdge: '#4a3a5c',
};

const RARITY_COLOR = {
  starter: '#8d8577', common: '#c9c2b4', uncommon: '#4db8e8',
  rare: '#f5c451', curse: '#8e4db8',
};
const TYPE_COLOR = { attack: '#c9403d', skill: '#2e7d6b', power: '#6b4db8', curse: '#4a3566' };

export function cardDef(card) {
  const base = CARDS[card.id];
  if (!card.up || !base.upgrade) return base;
  return { ...base, ...base.upgrade };
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color = PAL.ink, align = 'center', weight = 600, font = 'Georgia, "Times New Roman", serif') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function wrap(ctx, str, x, y, maxWidth, lineHeight, size, color) {
  ctx.font = `500 ${size}px "Segoe UI", system-ui, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const words = str.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else line = trial;
  }
  if (line) lines.push(line);
  lines.forEach((l, i) => ctx.fillText(l, x, y + i * lineHeight));
  return lines.length;
}

// Deterministic pseudo-random from an integer, for ash motes and stars.
function hash(n) {
  let x = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b);
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

function background(ctx, t, mood = 'descent') {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  if (mood === 'boss') {
    sky.addColorStop(0, '#1a0714');
    sky.addColorStop(0.55, '#38102a');
    sky.addColorStop(1, '#571f1e');
  } else if (mood === 'map') {
    sky.addColorStop(0, '#0d1026');
    sky.addColorStop(0.6, '#1d1a3a');
    sky.addColorStop(1, '#33233d');
  } else {
    sky.addColorStop(0, '#14102b');
    sky.addColorStop(0.5, '#2b1a3e');
    sky.addColorStop(1, '#4a2436');
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Stars / high ash.
  for (let i = 0; i < 90; i++) {
    const x = hash(i * 3 + 1) * W;
    const y = hash(i * 3 + 2) * 340;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.7 + i));
    ctx.fillStyle = `rgba(255,236,200,${0.5 * tw})`;
    ctx.fillRect(x, y, 2, 2);
  }
  // The ember moon.
  const moon = ctx.createRadialGradient(1085, 108, 8, 1085, 108, 130);
  moon.addColorStop(0, 'rgba(255,180,90,0.95)');
  moon.addColorStop(0.28, 'rgba(255,120,60,0.55)');
  moon.addColorStop(1, 'rgba(255,90,40,0)');
  ctx.fillStyle = moon;
  ctx.beginPath(); ctx.arc(1085, 108, 130, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffb36b';
  ctx.beginPath(); ctx.arc(1085, 108, 40, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(200,90,40,0.5)';
  ctx.beginPath(); ctx.arc(1072, 96, 9, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(1098, 122, 6, 0, Math.PI * 2); ctx.fill();

  // Mountain ridges, far to near, with a volcano on the left.
  ridge(ctx, 430, '#241a3d', 11, 90);
  // Volcano cone + lava seam.
  ctx.fillStyle = '#3d2653';
  ctx.beginPath();
  ctx.moveTo(-130, 520); ctx.lineTo(88, 338); ctx.lineTo(212, 338); ctx.lineTo(470, 520);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,170,110,0.35)';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(88, 338); ctx.lineTo(-130, 520); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(212, 338); ctx.lineTo(470, 520); ctx.stroke();
  ctx.strokeStyle = '#ff7a33';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(104, 340); ctx.lineTo(196, 340); ctx.stroke();
  ctx.strokeStyle = '#ffc46b';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(122, 340); ctx.lineTo(178, 340); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,140,60,0.9)';
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(150, 350); ctx.quadraticCurveTo(140, 440, 186, 515); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,190,100,0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(150, 350); ctx.quadraticCurveTo(212, 430, 262, 515); ctx.stroke();
  ridge(ctx, 520, '#1a1229', 29, 70);

  // Ground.
  const ground = ctx.createLinearGradient(0, 520, 0, H);
  ground.addColorStop(0, '#241631');
  ground.addColorStop(1, '#120b1d');
  ctx.fillStyle = ground;
  ctx.fillRect(0, 520, W, H - 520);
  ctx.strokeStyle = 'rgba(255,150,80,0.16)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, 520); ctx.lineTo(W, 520); ctx.stroke();
  // Cracked stone + lava veins on the floor.
  for (let i = 0; i < 14; i++) {
    const x = hash(i * 7 + 5) * W;
    const y = 545 + hash(i * 7 + 6) * 150;
    ctx.strokeStyle = `rgba(255,${110 + Math.floor(hash(i) * 60)},50,${0.12 + hash(i * 2) * 0.2})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 40 + hash(i * 3) * 70, y + 8 - hash(i * 4) * 16);
    ctx.lineTo(x + 90 + hash(i * 5) * 80, y + 4);
    ctx.stroke();
  }
  // Drifting ash.
  for (let i = 0; i < 70; i++) {
    const speed = 12 + hash(i * 11) * 26;
    const x = (hash(i * 11 + 1) * W + t * speed * 0.6) % W;
    const y = (hash(i * 11 + 2) * H + t * speed) % H;
    ctx.fillStyle = `rgba(255,${170 + Math.floor(hash(i) * 60)},110,${0.25 + hash(i * 3) * 0.45})`;
    ctx.beginPath(); ctx.arc(x, y, 1 + hash(i * 5) * 2.2, 0, Math.PI * 2); ctx.fill();
  }
  // Vignette.
  const vg = ctx.createRadialGradient(W / 2, H / 2, 380, W / 2, H / 2, 860);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);
}

function ridge(ctx, baseY, color, seed, amp) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 64) {
    const y = baseY - hash(seed + x) * amp - Math.sin(x * 0.004 + seed) * 26;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();
}

// ---------------------------------------------------------------- motifs
// Small procedural icons drawn inside card art windows and on relics.
function motif(ctx, art, cx, cy, s, hue) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const flame = (scale = 1, color = '#ff8a3d') => {
    ctx.save(); ctx.scale(scale, scale);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -34);
    ctx.quadraticCurveTo(20, -8, 16, 12);
    ctx.quadraticCurveTo(12, 30, 0, 32);
    ctx.quadraticCurveTo(-14, 30, -17, 10);
    ctx.quadraticCurveTo(-19, -10, 0, -34);
    ctx.fill();
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.quadraticCurveTo(10, 2, 8, 14);
    ctx.quadraticCurveTo(6, 24, 0, 25);
    ctx.quadraticCurveTo(-7, 24, -8, 13);
    ctx.quadraticCurveTo(-9, 0, 0, -12);
    ctx.fill();
    ctx.restore();
  };
  const blade = (angle = -0.7, color = '#e8ecf4') => {
    ctx.save(); ctx.rotate(angle);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -38); ctx.lineTo(6, -8); ctx.lineTo(4, 16); ctx.lineTo(-4, 16); ctx.lineTo(-6, -8);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f5c451';
    ctx.fillRect(-14, 16, 28, 6);
    ctx.fillStyle = '#6b4632';
    ctx.fillRect(-3.5, 22, 7, 14);
    ctx.restore();
  };
  const shield = (color = '#7fb2d9') => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -32); ctx.lineTo(26, -22); ctx.lineTo(26, 4);
    ctx.quadraticCurveTo(26, 26, 0, 36);
    ctx.quadraticCurveTo(-26, 26, -26, 4);
    ctx.lineTo(-26, -22);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(0, 30); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-20, -14); ctx.lineTo(20, -14); ctx.stroke();
  };
  switch (art) {
    case 'blade': blade(); flame(0.55); ctx.translate(16, 18); break;
    case 'dagger': blade(-0.9); break;
    case 'axe':
      ctx.strokeStyle = '#8a5a3a'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(-20, 36); ctx.lineTo(12, -34); ctx.stroke();
      ctx.fillStyle = '#dfe6f2';
      ctx.beginPath();
      ctx.moveTo(6, -38);
      ctx.quadraticCurveTo(38, -34, 40, -6);
      ctx.quadraticCurveTo(41, 12, 30, 22);
      ctx.quadraticCurveTo(24, 2, 12, -6);
      ctx.quadraticCurveTo(4, -18, 6, -38);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(36, -26); ctx.quadraticCurveTo(40, -4, 32, 16); ctx.stroke();
      ctx.fillStyle = '#f5c451';
      ctx.beginPath(); ctx.arc(10, -24, 5, 0, Math.PI * 2); ctx.fill();
      break;
    case 'hammer':
      ctx.strokeStyle = '#8a5a3a'; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(-8, 36); ctx.lineTo(10, -12); ctx.stroke();
      ctx.fillStyle = '#9aa7bd'; rr(ctx, -16, -36, 52, 26, 5); ctx.fill();
      ctx.fillStyle = '#c7d2e4'; rr(ctx, -16, -36, 52, 9, 4); ctx.fill();
      break;
    case 'shield': shield(); break;
    case 'stone':
      ctx.fillStyle = '#8d99ad';
      ctx.beginPath();
      ctx.moveTo(-30, 26); ctx.lineTo(-22, -14); ctx.lineTo(2, -32); ctx.lineTo(28, -10); ctx.lineTo(30, 26);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(30,36,50,0.6)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-22, -14); ctx.lineTo(4, 4); ctx.lineTo(28, -10); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(4, 4); ctx.lineTo(2, 26); ctx.stroke();
      break;
    case 'bulwark': shield('#5d8a6b'); break;
    case 'sparks':
      flame(0.8); ctx.save(); ctx.translate(-24, 12); flame(0.55, '#ffb36b'); ctx.restore();
      ctx.save(); ctx.translate(24, 12); flame(0.55, '#ff6b4a'); ctx.restore();
      break;
    case 'arc':
      ctx.strokeStyle = '#ff8a3d'; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.arc(0, 18, 34, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
      ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(0, 18, 34, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
      flame(0.6);
      break;
    case 'brand': case 'sear': case 'flare': case 'kindling': flame(1.05); break;
    case 'wildfire': case 'pyre':
      flame(1.15); ctx.save(); ctx.translate(-26, 16); flame(0.7, '#ff6b4a'); ctx.restore();
      ctx.save(); ctx.translate(26, 16); flame(0.7, '#ffb36b'); ctx.restore();
      break;
    case 'meteor':
      ctx.fillStyle = '#ffb36b';
      ctx.beginPath(); ctx.arc(12, 14, 17, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff7a33';
      ctx.beginPath(); ctx.arc(8, 18, 12, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,170,90,0.85)'; ctx.lineWidth = 6;
      for (const [dx, dy] of [[-6, -6], [-16, 2], [2, -16]]) {
        ctx.beginPath(); ctx.moveTo(12 + dx, 14 + dy); ctx.lineTo(-30 + dx, -28 + dy); ctx.stroke();
      }
      break;
    case 'cataclysm':
      for (const dx of [-26, 0, 26]) { ctx.save(); ctx.translate(dx, dx === 0 ? -8 : 6); flame(0.75); ctx.restore(); }
      break;
    case 'wind': case 'wind2':
      ctx.strokeStyle = '#bfe8e2'; ctx.lineWidth = 6;
      for (const [y, len] of [[-18, 52], [0, 64], [18, 46]]) {
        ctx.beginPath(); ctx.moveTo(-len / 2, y); ctx.quadraticCurveTo(6, y - 10, len / 2, y);
        ctx.quadraticCurveTo(len / 2 + 8, y + 4, len / 2 - 4, y + 10); ctx.stroke();
      }
      break;
    case 'smoke':
      for (const [x, y, r] of [[-18, 12, 17], [2, -2, 22], [20, 14, 15], [-2, 20, 19]]) {
        ctx.fillStyle = 'rgba(190,190,205,0.75)';
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      }
      break;
    case 'eye':
      ctx.fillStyle = '#f3e9d2';
      ctx.beginPath(); ctx.moveTo(-34, 0); ctx.quadraticCurveTo(0, -28, 34, 0); ctx.quadraticCurveTo(0, 28, -34, 0); ctx.fill();
      ctx.fillStyle = '#c9403d';
      ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1a1024';
      ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
      break;
    case 'heart':
      ctx.fillStyle = '#e5484d';
      ctx.beginPath();
      ctx.moveTo(0, 30);
      ctx.quadraticCurveTo(-38, 2, -26, -20);
      ctx.quadraticCurveTo(-14, -36, 0, -18);
      ctx.quadraticCurveTo(14, -36, 26, -20);
      ctx.quadraticCurveTo(38, 2, 0, 30);
      ctx.fill();
      ctx.save(); ctx.translate(0, -2); flame(0.5, '#ffd98a'); ctx.restore();
      break;
    case 'oath': shield('#b8a2e0'); flame(0.45); break;
    case 'blood':
      ctx.fillStyle = '#c92a3a';
      ctx.beginPath();
      ctx.moveTo(0, -34);
      ctx.quadraticCurveTo(22, -2, 18, 14);
      ctx.quadraticCurveTo(14, 32, 0, 32);
      ctx.quadraticCurveTo(-14, 32, -18, 14);
      ctx.quadraticCurveTo(-22, -2, 0, -34);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath(); ctx.arc(-6, 10, 5, 0, Math.PI * 2); ctx.fill();
      break;
    case 'riposte': blade(-0.6); ctx.save(); ctx.translate(20, 14); ctx.scale(0.62, 0.62); shield('#7fb2d9'); ctx.restore(); break;
    case 'phoenix':
      ctx.fillStyle = '#ff8a3d';
      ctx.beginPath();
      ctx.moveTo(0, 34); ctx.quadraticCurveTo(-6, 6, -38, -22); ctx.quadraticCurveTo(-12, -16, -8, -30);
      ctx.quadraticCurveTo(2, -12, 10, -34); ctx.quadraticCurveTo(14, -14, 38, -24);
      ctx.quadraticCurveTo(10, 8, 6, 34); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd98a';
      ctx.beginPath(); ctx.arc(0, 6, 9, 0, Math.PI * 2); ctx.fill();
      break;
    case 'ash':
      ctx.fillStyle = '#6e6478';
      ctx.beginPath(); ctx.ellipse(0, 20, 30, 13, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#8d819c';
      ctx.beginPath(); ctx.ellipse(-6, 12, 20, 10, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(160,150,175,0.8)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-4, 2); ctx.quadraticCurveTo(-12, -18, -2, -32); ctx.stroke();
      break;
    case 'lantern':
      ctx.strokeStyle = '#f5c451'; ctx.lineWidth = 4;
      rr(ctx, -15, -24, 30, 48, 7); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, -32, 9, Math.PI, 0); ctx.stroke();
      flame(0.55);
      break;
    case 'charm': case 'coal': flame(0.9, '#ff6b4a'); break;
    case 'plate': shield('#c7d2e4'); break;
    case 'feather':
      ctx.fillStyle = '#ffb36b';
      ctx.beginPath();
      ctx.moveTo(-6, 34); ctx.quadraticCurveTo(-26, -6, 16, -36);
      ctx.quadraticCurveTo(22, 2, 2, 30); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#c96a2e'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(-6, 34); ctx.lineTo(14, -32); ctx.stroke();
      break;
    case 'bellows':
      ctx.fillStyle = '#a9713f';
      ctx.beginPath(); ctx.moveTo(-30, -18); ctx.lineTo(18, -6); ctx.lineTo(18, 10); ctx.lineTo(-30, 22); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#8a5a3a'; ctx.fillRect(18, -3, 18, 9);
      ctx.strokeStyle = '#5d3d26'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-30, -18); ctx.lineTo(-38, -30); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-30, 22); ctx.lineTo(-38, 34); ctx.stroke();
      break;
    case 'idol':
      ctx.fillStyle = '#f5c451';
      ctx.beginPath(); ctx.arc(0, -18, 14, 0, Math.PI * 2); ctx.fill();
      rr(ctx, -16, -2, 32, 36, 8); ctx.fill();
      ctx.fillStyle = '#8a5a1e';
      ctx.beginPath(); ctx.arc(-5, -20, 3, 0, Math.PI * 2); ctx.arc(5, -20, 3, 0, Math.PI * 2); ctx.fill();
      break;
    case 'coil':
      ctx.strokeStyle = '#3fd0c9'; ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(8, -36); ctx.lineTo(-14, -2); ctx.lineTo(2, -2); ctx.lineTo(-10, 36); ctx.lineTo(18, -8); ctx.lineTo(2, -8);
      ctx.closePath(); ctx.stroke();
      break;
    default:
      flame(0.9, hue || '#ff8a3d');
  }
  ctx.restore();
}

// ---------------------------------------------------------------- figures
function shadow(ctx, x, y, w) {
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(x, y, w, w * 0.22, 0, 0, Math.PI * 2); ctx.fill();
}

function drawHero(ctx, x, y, s, t, hurtFlash) {
  const bob = Math.sin(t * 2.1) * 3;
  shadow(ctx, x, y + 8, 62 * s);
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(s, s);
  // Cloak.
  const cloak = ctx.createLinearGradient(0, -170, 0, 0);
  cloak.addColorStop(0, hurtFlash ? '#8a3a4a' : '#3a4a7d');
  cloak.addColorStop(1, '#1c2447');
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(0, -168);
  ctx.quadraticCurveTo(46, -150, 52, -86);
  ctx.quadraticCurveTo(58, -30, 66, 2);
  ctx.quadraticCurveTo(30, -12, 12, 2);
  ctx.quadraticCurveTo(-6, -12, -30, 2);
  ctx.quadraticCurveTo(-52, -10, -62, 2);
  ctx.quadraticCurveTo(-54, -60, -44, -104);
  ctx.quadraticCurveTo(-36, -152, 0, -168);
  ctx.fill();
  // Ember trim.
  ctx.strokeStyle = 'rgba(255,150,70,0.75)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-58, -4); ctx.quadraticCurveTo(-30, -14, 0, -2); ctx.quadraticCurveTo(32, -14, 62, -2);
  ctx.stroke();
  // Belt + boots.
  ctx.fillStyle = '#1a2145';
  ctx.fillRect(-40, -66, 80, 12);
  ctx.fillStyle = '#f5c451';
  rr(ctx, -9, -65, 18, 10, 3); ctx.fill();
  ctx.fillStyle = '#141a38';
  ctx.beginPath(); ctx.ellipse(-26, 0, 17, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(28, 0, 17, 7, 0, 0, Math.PI * 2); ctx.fill();
  // Hood + face shadow + glowing eyes.
  ctx.fillStyle = '#2c3866';
  ctx.beginPath();
  ctx.moveTo(-34, -128);
  ctx.quadraticCurveTo(-38, -172, -6, -186);
  ctx.quadraticCurveTo(10, -196, 26, -182);
  ctx.quadraticCurveTo(40, -168, 34, -128);
  ctx.quadraticCurveTo(0, -116, -34, -128);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,170,90,0.55)'; ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-34, -128); ctx.quadraticCurveTo(0, -114, 34, -128);
  ctx.stroke();
  ctx.fillStyle = '#0e1226';
  ctx.beginPath(); ctx.ellipse(4, -142, 23, 26, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffc46b';
  ctx.beginPath(); ctx.ellipse(-4, -146, 4.4, 3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(13, -146, 4.4, 3, 0, 0, Math.PI * 2); ctx.fill();
  // Scarf.
  ctx.fillStyle = '#c9403d';
  ctx.beginPath();
  ctx.moveTo(-24, -118); ctx.quadraticCurveTo(6, -106, 30, -118);
  ctx.quadraticCurveTo(34, -96, 16, -92); ctx.quadraticCurveTo(-8, -100, -26, -98);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-24, -104); ctx.quadraticCurveTo(-58, -88 + Math.sin(t * 3) * 5, -72, -58);
  ctx.quadraticCurveTo(-46, -66, -26, -84); ctx.closePath(); ctx.fill();
  // Arm + ember blade.
  ctx.strokeStyle = '#2c3866';
  ctx.lineWidth = 17;
  ctx.beginPath(); ctx.moveTo(34, -104); ctx.quadraticCurveTo(62, -88, 72, -62); ctx.stroke();
  ctx.save();
  ctx.translate(74, -58);
  ctx.rotate(0.85 + Math.sin(t * 2.1) * 0.05);
  const bladeGrad = ctx.createLinearGradient(0, -96, 0, 0);
  bladeGrad.addColorStop(0, '#ffe2a8');
  bladeGrad.addColorStop(0.5, '#ffb36b');
  bladeGrad.addColorStop(1, '#e8ecf4');
  ctx.fillStyle = bladeGrad;
  ctx.beginPath();
  ctx.moveTo(0, -100); ctx.lineTo(7, -30); ctx.lineTo(4, 0); ctx.lineTo(-4, 0); ctx.lineTo(-7, -30);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f5c451'; ctx.fillRect(-15, 0, 30, 6);
  ctx.fillStyle = '#6b4632'; ctx.fillRect(-4, 6, 8, 16);
  ctx.restore();
  // Lantern in the other hand.
  ctx.strokeStyle = '#2c3866'; ctx.lineWidth = 15;
  ctx.beginPath(); ctx.moveTo(-36, -100); ctx.quadraticCurveTo(-58, -80, -60, -54); ctx.stroke();
  const glow = ctx.createRadialGradient(-60, -34, 4, -60, -34, 58);
  glow.addColorStop(0, 'rgba(255,196,107,0.8)');
  glow.addColorStop(1, 'rgba(255,140,60,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(-60, -34, 58, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#f5c451'; ctx.lineWidth = 3.5;
  rr(ctx, -72, -52, 24, 36, 6); ctx.stroke();
  motif(ctx, 'kindling', -60, -34, 0.42);
  ctx.restore();
}

function eyes(ctx, x, y, gap, color = '#ffd98a', r = 4) {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.ellipse(x - gap, y, r, r * 0.75, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x + gap, y, r, r * 0.75, 0, 0, Math.PI * 2); ctx.fill();
}

function drawEnemyFigure(ctx, kind, x, y, s, t, flash) {
  const bob = Math.sin(t * 2.4 + x * 0.01) * 4;
  shadow(ctx, x, y + 8, 66 * s);
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(s, s);
  const body = (c1, c2) => {
    const g = ctx.createLinearGradient(0, -190, 0, 0);
    g.addColorStop(0, flash ? '#e8b4b8' : c1);
    g.addColorStop(1, flash ? '#b87a84' : c2);
    return g;
  };
  if (kind === 'imp') {
    ctx.fillStyle = body('#c9552e', '#7d2c1c');
    ctx.beginPath(); ctx.ellipse(0, -62, 46, 58, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = body('#e0703a', '#8a3620');
    ctx.beginPath(); ctx.arc(0, -128, 38, 0, Math.PI * 2); ctx.fill();
    // Horns + ears.
    ctx.fillStyle = '#f3e2c2';
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(dir * 20, -156); ctx.quadraticCurveTo(dir * 48, -182, dir * 42, -138);
      ctx.quadraticCurveTo(dir * 30, -146, dir * 16, -140); ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(dir * 34, -130); ctx.lineTo(dir * 64, -142); ctx.lineTo(dir * 40, -106); ctx.closePath(); ctx.fill();
    }
    eyes(ctx, 0, -134, 14, '#ffe9a8', 5.5);
    ctx.fillStyle = '#4a1408';
    ctx.beginPath(); ctx.ellipse(0, -106, 17, 10, 0, 0, Math.PI); ctx.fill();
    ctx.fillStyle = '#fff4d6';
    for (const dx of [-11, -4, 4, 11]) {
      ctx.beginPath(); ctx.moveTo(dx - 3, -107); ctx.lineTo(dx + 3, -107); ctx.lineTo(dx, -97); ctx.closePath(); ctx.fill();
    }
    // Belly flame + claws.
    motif(ctx, 'kindling', 0, -58, 0.62);
    ctx.strokeStyle = body('#a84426', '#6e2415'); ctx.lineWidth = 15;
    ctx.beginPath(); ctx.moveTo(-40, -84); ctx.quadraticCurveTo(-70, -58, -64, -26); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(40, -84); ctx.quadraticCurveTo(70, -58, 64, -26); ctx.stroke();
    ctx.strokeStyle = '#f3e2c2'; ctx.lineWidth = 4;
    for (const dir of [-1, 1]) for (const dy of [-4, 5, 14]) {
      ctx.beginPath(); ctx.moveTo(dir * 64, -26 + dy); ctx.lineTo(dir * 78, -16 + dy); ctx.stroke();
    }
    ctx.fillStyle = '#5d1d10';
    ctx.beginPath(); ctx.ellipse(-24, -4, 17, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(24, -4, 17, 8, 0, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'wolf') {
    ctx.fillStyle = body('#5d5a72', '#35324a');
    ctx.beginPath(); ctx.ellipse(4, -66, 78, 42, 0, 0, Math.PI * 2); ctx.fill();
    // Legs.
    ctx.fillRect(-58, -52, 15, 50); ctx.fillRect(-30, -52, 15, 50);
    ctx.fillRect(38, -52, 15, 50); ctx.fillRect(62, -52, 15, 50);
    // Tail.
    ctx.strokeStyle = body('#4a4763', '#2c2a3f'); ctx.lineWidth = 17;
    ctx.beginPath(); ctx.moveTo(74, -84); ctx.quadraticCurveTo(118, -96, 124, -52); ctx.stroke();
    // Head.
    ctx.fillStyle = body('#6b6884', '#3d3a55');
    ctx.beginPath(); ctx.ellipse(-76, -104, 40, 34, -0.25, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-104, -92); ctx.lineTo(-146, -76); ctx.lineTo(-140, -58); ctx.lineTo(-98, -66);
    ctx.closePath(); ctx.fill();
    for (const dx of [-92, -62]) {
      ctx.beginPath(); ctx.moveTo(dx, -130); ctx.lineTo(dx + 6, -162); ctx.lineTo(dx + 20, -128); ctx.closePath(); ctx.fill();
    }
    eyes(ctx, -88, -110, 13, '#ffb36b', 5);
    ctx.fillStyle = '#191626';
    ctx.beginPath(); ctx.ellipse(-142, -70, 8, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff4d6';
    for (const dx of [-128, -116, -104]) {
      ctx.beginPath(); ctx.moveTo(dx, -62); ctx.lineTo(dx + 6, -62); ctx.lineTo(dx + 3, -50); ctx.closePath(); ctx.fill();
    }
    // Ember mane.
    for (let i = 0; i < 6; i++) {
      ctx.save(); ctx.translate(-52 + i * 16, -104 + Math.sin(i * 1.7) * 7); ctx.rotate(0.5);
      motif(ctx, 'kindling', 0, 0, 0.42, '#ff8a3d'); ctx.restore();
    }
  } else if (kind === 'sentry' || kind === 'knight' || kind === 'king') {
    const royal = kind === 'king';
    const armor = royal ? body('#9a7ab0', '#5c3d72') : kind === 'knight' ? body('#a9714f', '#5d3620') : body('#8d99ad', '#4a5064');
    // Cape: deep and dark so the armor reads against it.
    ctx.fillStyle = royal ? '#38122a' : kind === 'knight' ? '#3d1414' : '#1e2230';
    ctx.beginPath();
    ctx.moveTo(-40, -152); ctx.quadraticCurveTo(-80, -70, -66, 2);
    ctx.quadraticCurveTo(-30, -12, 0, 2);
    ctx.quadraticCurveTo(30, -12, 66, 2);
    ctx.quadraticCurveTo(80, -70, 40, -152);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = royal ? 'rgba(255,138,176,0.55)' : 'rgba(255,170,90,0.45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-62, -2); ctx.quadraticCurveTo(-30, -14, 0, -2); ctx.quadraticCurveTo(30, -14, 62, -2);
    ctx.stroke();
    // Legs + torso.
    ctx.fillStyle = armor;
    rr(ctx, -36, -64, 26, 64, 8); ctx.fill();
    rr(ctx, 12, -64, 26, 64, 8); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(-36, -26, 26, 7); ctx.fillRect(12, -26, 26, 7);
    ctx.fillStyle = armor;
    ctx.beginPath();
    ctx.moveTo(-46, -152); ctx.lineTo(46, -152); ctx.lineTo(36, -58); ctx.lineTo(-36, -58);
    ctx.closePath(); ctx.fill();
    // Breastplate sheen + trim + belt.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.moveTo(-46, -152); ctx.lineTo(-8, -152); ctx.lineTo(-16, -58); ctx.lineTo(-36, -58);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,220,170,0.75)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-42, -122); ctx.lineTo(42, -122); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -152); ctx.lineTo(0, -66); ctx.stroke();
    ctx.fillStyle = '#2c1c30';
    ctx.fillRect(-38, -72, 76, 14);
    ctx.fillStyle = '#f5c451';
    rr(ctx, -10, -71, 20, 12, 3); ctx.fill();
    motif(ctx, 'kindling', 0, -100, 0.55);
    // Pauldrons + arms.
    ctx.fillStyle = armor;
    ctx.beginPath(); ctx.arc(-50, -146, 24, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(50, -146, 24, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = armor; ctx.lineWidth = 19;
    ctx.beginPath(); ctx.moveTo(-52, -138); ctx.quadraticCurveTo(-72, -92, -62, -48); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(52, -138); ctx.quadraticCurveTo(76, -104, 80, -70); ctx.stroke();
    // Shield.
    ctx.save(); ctx.translate(-66, -78); ctx.scale(0.95, 0.95);
    motif(ctx, 'shield', 0, 0, 1, royal ? '#9b7bff' : '#7fb2d9'); ctx.restore();
    // Weapon.
    ctx.save(); ctx.translate(82, -66); ctx.rotate(0.5);
    ctx.fillStyle = '#e8ecf4';
    ctx.beginPath(); ctx.moveTo(0, -108); ctx.lineTo(8, -34); ctx.lineTo(4, 0); ctx.lineTo(-4, 0); ctx.lineTo(-8, -34); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f5c451'; ctx.fillRect(-16, 0, 32, 7);
    ctx.fillStyle = '#4a2c1c'; ctx.fillRect(-4, 7, 8, 18);
    ctx.restore();
    // Helm: pale steel with a dark visor slit, distinct from the armor.
    ctx.fillStyle = royal ? '#c9b3dd' : kind === 'knight' ? '#d8c2ae' : '#c7d2e4';
    ctx.beginPath(); ctx.arc(0, -182, 33, Math.PI, 0); ctx.lineTo(30, -144); ctx.lineTo(-30, -144); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(6, -214, 24, 70);
    ctx.fillStyle = '#12101e';
    rr(ctx, -25, -180, 50, 16, 8); ctx.fill();
    eyes(ctx, 0, -172, 12, royal ? '#ff8ab0' : '#ffb36b', 4.5);
    ctx.strokeStyle = 'rgba(40,26,50,0.6)'; ctx.lineWidth = 3;
    for (const dx of [-14, -5, 5, 14]) {
      ctx.beginPath(); ctx.moveTo(dx, -158); ctx.lineTo(dx, -146); ctx.stroke();
    }
    if (royal) {
      ctx.fillStyle = '#f5c451';
      ctx.beginPath();
      ctx.moveTo(-32, -204); ctx.lineTo(-32, -232); ctx.lineTo(-16, -212); ctx.lineTo(0, -240);
      ctx.lineTo(16, -212); ctx.lineTo(32, -232); ctx.lineTo(32, -204);
      ctx.closePath(); ctx.fill();
      motif(ctx, 'kindling', 0, -196, 0.4);
    } else if (kind === 'knight') {
      ctx.strokeStyle = '#ff7a33'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(0, -214); ctx.quadraticCurveTo(26, -196, 22, -164); ctx.stroke();
    } else {
      ctx.fillStyle = '#4a5064'; ctx.fillRect(-4, -226, 8, 22);
    }
  } else if (kind === 'acolyte' || kind === 'witch') {
    const witch = kind === 'witch';
    const robe = witch ? body('#7d4490', '#40204d') : body('#9a5f36', '#54300f');
    ctx.fillStyle = robe;
    ctx.beginPath();
    ctx.moveTo(0, -158);
    ctx.quadraticCurveTo(44, -140, 48, -70);
    ctx.quadraticCurveTo(54, -24, 64, 0);
    ctx.quadraticCurveTo(0, -14, -64, 0);
    ctx.quadraticCurveTo(-54, -24, -48, -70);
    ctx.quadraticCurveTo(-44, -140, 0, -158);
    ctx.fill();
    ctx.strokeStyle = witch ? 'rgba(200,140,255,0.6)' : 'rgba(255,170,90,0.65)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-58, -6); ctx.quadraticCurveTo(0, -18, 58, -6); ctx.stroke();
    // Head + hood/hat.
    ctx.fillStyle = '#e8c39a';
    ctx.beginPath(); ctx.arc(0, -146, 25, 0, Math.PI * 2); ctx.fill();
    if (witch) {
      ctx.fillStyle = '#4a2560';
      ctx.beginPath(); ctx.ellipse(0, -164, 52, 12, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-28, -166); ctx.quadraticCurveTo(-6, -226, 30, -238);
      ctx.quadraticCurveTo(16, -198, 28, -166); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#9b7bff'; ctx.fillRect(-28, -176, 56, 9);
    } else {
      ctx.fillStyle = '#5d3620';
      ctx.beginPath(); ctx.arc(0, -152, 31, Math.PI * 0.95, Math.PI * 2.05); ctx.lineTo(24, -128); ctx.lineTo(-24, -128); ctx.closePath(); ctx.fill();
    }
    eyes(ctx, 0, -148, 10, witch ? '#d8a8ff' : '#ffb36b', 4);
    ctx.strokeStyle = '#8a5a44'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, -132, 8, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    // Staff with orb.
    ctx.strokeStyle = '#6b4632'; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(58, 0); ctx.lineTo(70, -176); ctx.stroke();
    const orbGlow = ctx.createRadialGradient(72, -192, 4, 72, -192, 52);
    orbGlow.addColorStop(0, witch ? 'rgba(200,140,255,0.9)' : 'rgba(255,170,90,0.9)');
    orbGlow.addColorStop(1, 'rgba(255,120,60,0)');
    ctx.fillStyle = orbGlow;
    ctx.beginPath(); ctx.arc(72, -192, 52, 0, Math.PI * 2); ctx.fill();
    motif(ctx, 'kindling', 72, -192, 0.66, witch ? '#c88cff' : '#ff8a3d');
    ctx.strokeStyle = robe; ctx.lineWidth = 16;
    ctx.beginPath(); ctx.moveTo(36, -116); ctx.quadraticCurveTo(58, -104, 64, -84); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-36, -116); ctx.quadraticCurveTo(-60, -92, -54, -60); ctx.stroke();
    motif(ctx, witch ? 'eye' : 'brand', 0, -76, 0.6);
  } else if (kind === 'golem') {
    const rock = body('#7d6a5c', '#453830');
    ctx.fillStyle = rock;
    ctx.fillRect(-52, -58, 34, 58); ctx.fillRect(20, -58, 34, 58);
    ctx.beginPath();
    ctx.moveTo(-66, -158); ctx.lineTo(62, -166); ctx.lineTo(74, -64); ctx.lineTo(-58, -54);
    ctx.closePath(); ctx.fill();
    // Boulder shoulders + arms.
    ctx.beginPath(); ctx.arc(-72, -140, 36, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(72, -140, 36, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = rock; ctx.lineWidth = 34;
    ctx.beginPath(); ctx.moveTo(-76, -124); ctx.quadraticCurveTo(-96, -70, -84, -24); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(76, -124); ctx.quadraticCurveTo(96, -70, 84, -24); ctx.stroke();
    ctx.fillStyle = rock;
    ctx.beginPath(); ctx.arc(-84, -18, 24, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(84, -18, 24, 0, Math.PI * 2); ctx.fill();
    // Head sunk into torso.
    ctx.fillStyle = body('#8d7a68', '#504036');
    rr(ctx, -30, -196, 60, 46, 12); ctx.fill();
    eyes(ctx, 0, -176, 13, '#ffc46b', 5);
    ctx.fillStyle = '#2c2018';
    rr(ctx, -16, -160, 32, 7, 3); ctx.fill();
    // Lava cracks.
    ctx.strokeStyle = 'rgba(255,140,60,0.95)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(-40, -140); ctx.lineTo(-14, -108); ctx.lineTo(-30, -76); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(38, -150); ctx.lineTo(16, -116); ctx.lineTo(34, -84); ctx.stroke();
    motif(ctx, 'kindling', 0, -104, 0.8);
  }
  ctx.restore();
}

// ---------------------------------------------------------------- cards
export function drawCard(ctx, card, x, y, w, opts = {}) {
  const def = cardDef(card);
  const h = w * 1.42;
  const rarity = RARITY_COLOR[def.rarity] || '#c9c2b4';
  ctx.save();
  if (opts.angle) {
    ctx.translate(x + w / 2, y + h / 2);
    ctx.rotate(opts.angle);
    ctx.translate(-w / 2, -h / 2);
    x = 0; y = 0;
  }
  // Shadow + body.
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  rr(ctx, x + 4, y + 7, w, h, 14); ctx.fill();
  const bodyGrad = ctx.createLinearGradient(x, y, x, y + h);
  bodyGrad.addColorStop(0, def.rarity === 'curse' ? '#3a2a4d' : '#3d3350');
  bodyGrad.addColorStop(0.45, '#2a2138');
  bodyGrad.addColorStop(1, '#1d1628');
  ctx.fillStyle = bodyGrad;
  rr(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = opts.selected ? '#ffc46b' : rarity;
  ctx.lineWidth = opts.selected ? 4 : 2.6;
  rr(ctx, x, y, w, h, 14); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 1.2;
  rr(ctx, x + 5, y + 5, w - 10, h - 10, 10); ctx.stroke();

  // Name plate (shrinks to fit beside the cost orb).
  const displayName = def.name + (card.up ? '+' : '');
  let nameSize = Math.max(13, w * 0.105);
  ctx.font = `600 ${nameSize}px Georgia, "Times New Roman", serif`;
  const nameMax = w * 0.58;
  const measured = ctx.measureText(displayName).width;
  if (measured > nameMax) nameSize = Math.max(10.5, nameSize * nameMax / measured);
  text(ctx, displayName, x + w / 2 + 14, y + h * 0.085, nameSize,
    card.up ? '#8fe3a8' : PAL.ink);
  // Cost orb.
  const orbR = w * 0.135;
  const orbGrad = ctx.createRadialGradient(x + orbR * 0.8, y + orbR * 0.7, 2, x + orbR, y + orbR, orbR * 1.3);
  const affordable = opts.affordable !== false;
  orbGrad.addColorStop(0, affordable ? '#ffe2a8' : '#9a8f7d');
  orbGrad.addColorStop(0.6, affordable ? '#ff9a3d' : '#6e6455');
  orbGrad.addColorStop(1, affordable ? '#c95a1e' : '#4d463c');
  ctx.fillStyle = orbGrad;
  ctx.beginPath(); ctx.arc(x + orbR + 2, y + orbR + 2, orbR, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,240,210,0.85)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x + orbR + 2, y + orbR + 2, orbR, 0, Math.PI * 2); ctx.stroke();
  text(ctx, def.cost >= 99 ? '✕' : String(def.cost), x + orbR + 2, y + orbR + 3, orbR * 1.15, '#2a1608', 'center', 800,
    '"Segoe UI", system-ui, sans-serif');

  // Art window.
  const ax = x + w * 0.09, ay = y + h * 0.155, aw = w * 0.82, ah = h * 0.40;
  const artGrad = ctx.createLinearGradient(ax, ay, ax, ay + ah);
  if (def.type === 'attack') { artGrad.addColorStop(0, '#5c2430'); artGrad.addColorStop(1, '#2e1626'); }
  else if (def.type === 'skill') { artGrad.addColorStop(0, '#1e4a44'); artGrad.addColorStop(1, '#16283a'); }
  else if (def.type === 'power') { artGrad.addColorStop(0, '#3d2a63'); artGrad.addColorStop(1, '#221638'); }
  else { artGrad.addColorStop(0, '#33244a'); artGrad.addColorStop(1, '#1a1226'); }
  ctx.fillStyle = artGrad;
  rr(ctx, ax, ay, aw, ah, 9); ctx.fill();
  ctx.save();
  rr(ctx, ax, ay, aw, ah, 9); ctx.clip();
  // Art backdrop: ridge + glow behind the motif.
  const glow = ctx.createRadialGradient(ax + aw / 2, ay + ah * 0.55, 4, ax + aw / 2, ay + ah * 0.55, aw * 0.55);
  glow.addColorStop(0, 'rgba(255,190,110,0.4)');
  glow.addColorStop(1, 'rgba(255,140,60,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(ax, ay, aw, ah);
  ctx.fillStyle = 'rgba(10,6,18,0.55)';
  ctx.beginPath();
  ctx.moveTo(ax, ay + ah);
  ctx.lineTo(ax + aw * 0.3, ay + ah * 0.62);
  ctx.lineTo(ax + aw * 0.55, ay + ah * 0.8);
  ctx.lineTo(ax + aw * 0.78, ay + ah * 0.58);
  ctx.lineTo(ax + aw, ay + ah);
  ctx.closePath(); ctx.fill();
  motif(ctx, def.art, ax + aw / 2, ay + ah * 0.52, (w / 150) * 0.92);
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,0.2)'; ctx.lineWidth = 1.4;
  rr(ctx, ax, ay, aw, ah, 9); ctx.stroke();

  // Type ribbon.
  const ribbonY = ay + ah + h * 0.045;
  ctx.fillStyle = TYPE_COLOR[def.type] || '#555';
  const label = def.type.toUpperCase();
  ctx.font = `700 ${Math.max(10, w * 0.072)}px "Segoe UI", system-ui, sans-serif`;
  const labelW = ctx.measureText(label).width + 22;
  rr(ctx, x + w / 2 - labelW / 2, ribbonY - h * 0.032, labelW, h * 0.064, 8); ctx.fill();
  text(ctx, label, x + w / 2, ribbonY + 1, Math.max(10, w * 0.072), '#fff6e6', 'center', 700,
    '"Segoe UI", system-ui, sans-serif');

  // Rules text.
  wrap(ctx, def.text, x + w / 2, ribbonY + h * 0.10, w * 0.84, h * 0.078,
    Math.max(11.5, w * 0.088), '#e9dfc9');
  if (opts.dim) {
    ctx.fillStyle = 'rgba(10,8,18,0.45)';
    rr(ctx, x, y, w, h, 14); ctx.fill();
  }
  ctx.restore();
  return h;
}

// ---------------------------------------------------------------- chrome
function panel(ctx, x, y, w, h, alpha = 0.88) {
  ctx.fillStyle = `rgba(24,18,32,${alpha})`;
  rr(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = PAL.panelEdge; ctx.lineWidth = 2;
  rr(ctx, x, y, w, h, 16); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,190,120,0.25)'; ctx.lineWidth = 1.2;
  rr(ctx, x + 4, y + 4, w - 8, h - 8, 12); ctx.stroke();
}

function button(ctx, G, id, x, y, w, h, label, opts = {}) {
  const hover = G.mouse.x >= x && G.mouse.x <= x + w && G.mouse.y >= y && G.mouse.y <= y + h;
  const enabled = opts.enabled !== false;
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  rr(ctx, x + 3, y + 5, w, h, 12); ctx.fill();
  const g = ctx.createLinearGradient(x, y, x, y + h);
  if (!enabled) { g.addColorStop(0, '#4a4356'); g.addColorStop(1, '#332c40'); }
  else if (opts.primary) { g.addColorStop(0, hover ? '#ffb36b' : '#ff9a3d'); g.addColorStop(1, hover ? '#e0701e' : '#c95a1e'); }
  else { g.addColorStop(0, hover ? '#57456e' : '#46365c'); g.addColorStop(1, hover ? '#3d2c50' : '#2e213f'); }
  ctx.fillStyle = g;
  rr(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = opts.primary ? '#ffd98a' : '#7d669e';
  ctx.lineWidth = 2;
  rr(ctx, x, y, w, h, 12); ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, opts.size || 19,
    enabled ? (opts.primary ? '#2a1608' : PAL.ink) : PAL.faint, 'center', 700);
  if (enabled) G.ui.buttons.push({ id, x, y, w, h });
  return hover && enabled;
}

function hpBar(ctx, x, y, w, hp, maxHp, hgt = 16) {
  ctx.fillStyle = 'rgba(8,6,14,0.75)';
  rr(ctx, x, y, w, hgt, hgt / 2); ctx.fill();
  const frac = Math.max(0, Math.min(1, hp / maxHp));
  if (frac > 0) {
    const g = ctx.createLinearGradient(x, y, x + w, y);
    g.addColorStop(0, '#c92a3a');
    g.addColorStop(1, '#e5484d');
    ctx.fillStyle = g;
    rr(ctx, x + 2, y + 2, Math.max(hgt - 4, (w - 4) * frac), hgt - 4, (hgt - 4) / 2); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,220,190,0.35)'; ctx.lineWidth = 1.4;
  rr(ctx, x, y, w, hgt, hgt / 2); ctx.stroke();
  text(ctx, `${Math.max(0, hp)} / ${maxHp}`, x + w / 2, y + hgt / 2 + 0.5, hgt * 0.78, '#fff2e2',
    'center', 700, '"Segoe UI", system-ui, sans-serif');
}

function statusChips(ctx, x, y, c, alignRight = false) {
  const chips = [];
  if (c.block > 0) chips.push([`⛨ ${c.block}`, '#7fb2d9']);
  if (c.strength) chips.push([`Str ${c.strength > 0 ? '+' : ''}${c.strength}`, '#ffb36b']);
  if (c.vuln > 0) chips.push([`Vuln ${c.vuln}`, '#e5484d']);
  if (c.weak > 0) chips.push([`Weak ${c.weak}`, '#9b7bff']);
  if (c.burn > 0) chips.push([`Burn ${c.burn}`, '#ff7a33']);
  let cx = x;
  ctx.font = '700 14px "Segoe UI", system-ui, sans-serif';
  const widths = chips.map(([label]) => ctx.measureText(label).width + 18);
  if (alignRight) cx = x - widths.reduce((a, b) => a + b + 6, -6);
  chips.forEach(([label, color], i) => {
    ctx.fillStyle = 'rgba(12,9,20,0.82)';
    rr(ctx, cx, y, widths[i], 24, 12); ctx.fill();
    ctx.strokeStyle = color; ctx.lineWidth = 1.6;
    rr(ctx, cx, y, widths[i], 24, 12); ctx.stroke();
    text(ctx, label, cx + widths[i] / 2, y + 12.5, 14, color, 'center', 700, '"Segoe UI", system-ui, sans-serif');
    cx += widths[i] + 6;
  });
}

function topBar(ctx, G) {
  const run = G.run;
  ctx.fillStyle = 'rgba(10,7,18,0.72)';
  ctx.fillRect(0, 0, W, 52);
  ctx.strokeStyle = 'rgba(255,170,90,0.3)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(0, 52); ctx.lineTo(W, 52); ctx.stroke();
  // HP heart + bar.
  motif(ctx, 'heart', 34, 26, 0.42);
  hpBar(ctx, 58, 16, 168, run.hp, run.maxHp, 21);
  // Gold.
  ctx.fillStyle = PAL.gold;
  ctx.beginPath(); ctx.arc(258, 26, 11, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#b8860b'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(258, 26, 11, 0, Math.PI * 2); ctx.stroke();
  text(ctx, String(run.gold), 278, 27, 19, PAL.gold, 'left', 700, '"Segoe UI", system-ui, sans-serif');
  // Floor.
  text(ctx, `Floor ${Math.min(run.floor + 1, 9)} / 9`, 356, 27, 17, PAL.dim, 'left', 600,
    '"Segoe UI", system-ui, sans-serif');
  // Relics.
  let rx = 486;
  for (const id of run.relics) {
    ctx.fillStyle = 'rgba(30,22,44,0.9)';
    ctx.beginPath(); ctx.arc(rx, 26, 19, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#7d669e'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(rx, 26, 19, 0, Math.PI * 2); ctx.stroke();
    motif(ctx, RELICS[id].art, rx, 26, 0.42);
    if (Math.hypot(G.mouse.x - rx, G.mouse.y - 26) < 20) G.ui.tooltip = `${RELICS[id].name} — ${RELICS[id].text}`;
    rx += 46;
  }
  // Deck + help + mute buttons (right side).
  button(ctx, G, 'deck', W - 252, 8, 118, 36, `Deck (${run.deck.length})`, { size: 16 });
  button(ctx, G, 'help', W - 124, 8, 52, 36, '?', { size: 18 });
  button(ctx, G, 'mute', W - 62, 8, 52, 36, G.muted ? '✕♪' : '♪', { size: 17 });
}

function tooltip(ctx, G) {
  if (!G.ui.tooltip) return;
  ctx.font = '500 15px "Segoe UI", system-ui, sans-serif';
  const w = Math.min(460, ctx.measureText(G.ui.tooltip).width + 28);
  const x = Math.max(10, Math.min(W - w - 10, G.mouse.x - w / 2));
  const y = Math.min(H - 64, G.mouse.y + 24);
  panel(ctx, x, y, w, 44, 0.95);
  wrap(ctx, G.ui.tooltip, x + w / 2, y + 22, w - 22, 18, 15, PAL.ink);
}

// ---------------------------------------------------------------- screens
function drawTitle(ctx, G, t) {
  background(ctx, t);
  drawHero(ctx, 300, 560, 1.35, t, false);
  drawEnemyFigure(ctx, 'king', 1000, 560, 1.25, t, false);
  text(ctx, 'EMBERFALL', W / 2, 168, 92, '#ffd98a', 'center', 800);
  text(ctx, 'D E S C E N T', W / 2, 238, 44, PAL.ember, 'center', 700);
  ctx.strokeStyle = 'rgba(255,170,90,0.7)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(W / 2 - 240, 278); ctx.lineTo(W / 2 + 240, 278); ctx.stroke();
  motif(ctx, 'kindling', W / 2, 278, 0.5);
  wrap(ctx, 'A roguelike deckbuilder. Climb nine floors of the burning mountain, ' +
    'build your deck card by card, and put out the Ashbound King.',
    W / 2, 322, 640, 26, 19, '#e9dfc9');
  button(ctx, G, 'start', W / 2 - 150, 392, 300, 62, 'Begin the Descent', { primary: true, size: 24 });
  button(ctx, G, 'howto', W / 2 - 150, 470, 300, 50, 'How to Play', { size: 19 });
  text(ctx, `Seed ${G.seed} · every run is different · death is permanent`,
    W / 2, 566, 16, PAL.dim, 'center', 500, '"Segoe UI", system-ui, sans-serif');
  text(ctx, 'Click cards to play them · 1–9 also plays · Space ends the turn · D views your deck',
    W / 2, 596, 15, PAL.faint, 'center', 500, '"Segoe UI", system-ui, sans-serif');
}

const NODE_STYLE = {
  battle: ['⚔', '#e0703a', 'Battle'],
  elite: ['☠', '#e5484d', 'Elite'],
  rest: ['🔥', '#3fd0c9', 'Rest'],
  event: ['?', '#9b7bff', 'Event'],
  treasure: ['◆', '#f5c451', 'Treasure'],
  boss: ['♛', '#ff8ab0', 'Boss'],
};

export function mapNodePos(node) {
  // Rows run bottom (floor 1) to top (boss); x is the node's lane 0..1.
  const x = 240 + node.lane * 800;
  const y = 654 - node.floor * 61;
  return { x, y };
}

function drawMap(ctx, G, t) {
  background(ctx, t, 'map');
  topBar(ctx, G);
  const run = G.run;
  text(ctx, 'The Burning Mountain', W / 2, 86, 34, '#ffd98a');
  text(ctx, 'Choose your path upward. The King waits at the summit.',
    W / 2, 118, 16, PAL.dim, 'center', 500, '"Segoe UI", system-ui, sans-serif');
  // Edges.
  for (const node of run.map) {
    const a = mapNodePos(node);
    for (const nextId of node.next) {
      const b = mapNodePos(run.map[nextId]);
      const taken = run.path.includes(node.id) && run.path.includes(nextId);
      const open = node.id === run.nodeId && !run.visited.has(nextId);
      ctx.strokeStyle = taken ? 'rgba(255,196,107,0.95)' : open ? 'rgba(255,170,90,0.65)' : 'rgba(150,140,180,0.32)';
      ctx.lineWidth = taken || open ? 3.4 : 2;
      ctx.setLineDash(taken ? [] : [7, 7]);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  // Nodes.
  for (const node of run.map) {
    const { x, y } = mapNodePos(node);
    const [icon, color, label] = NODE_STYLE[node.type];
    const reachable = G.reachable.includes(node.id);
    const current = node.id === run.nodeId;
    const visited = run.visited.has(node.id);
    const r = node.type === 'boss' ? 34 : 25;
    if (reachable) {
      const pulse = 1 + Math.sin(t * 4) * 0.1;
      ctx.strokeStyle = 'rgba(255,196,107,0.85)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y, (r + 8) * pulse, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath(); ctx.arc(x + 3, y + 5, r, 0, Math.PI * 2); ctx.fill();
    const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.4, 4, x, y, r * 1.25);
    g.addColorStop(0, visited && !current ? '#4a4356' : '#46365c');
    g.addColorStop(1, visited && !current ? '#2c2638' : '#241a36');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = current ? '#ffc46b' : reachable ? color : visited ? '#5d5470' : color;
    ctx.lineWidth = current || reachable ? 3.4 : 2.2;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
    text(ctx, icon, x, y + 1, r * 0.95, visited && !current ? PAL.faint : color, 'center', 700,
      '"Segoe UI", system-ui, sans-serif');
    if (reachable && node.type !== 'boss') {
      text(ctx, label, x, y + r + 15, 14, reachable ? '#ffd98a' : PAL.dim, 'center', 600,
        '"Segoe UI", system-ui, sans-serif');
    }
    if (current) {
      // Little hero marker above the current node.
      ctx.fillStyle = '#ffc46b';
      ctx.beginPath();
      ctx.moveTo(x, y - r - 16); ctx.lineTo(x - 8, y - r - 30); ctx.lineTo(x + 8, y - r - 30);
      ctx.closePath(); ctx.fill();
    }
    if (reachable) G.ui.mapNodes.push({ id: node.id, x, y, r: r + 10 });
  }
  // Legend.
  panel(ctx, 28, 470, 168, 218, 0.78);
  text(ctx, 'Legend', 112, 496, 17, '#ffd98a');
  Object.values(NODE_STYLE).forEach(([icon, color, label], i) => {
    text(ctx, icon, 58, 530 + i * 27, 18, color, 'center', 700, '"Segoe UI", system-ui, sans-serif');
    text(ctx, label, 82, 530 + i * 27, 15, PAL.ink, 'left', 500, '"Segoe UI", system-ui, sans-serif');
  });
  // Run summary.
  panel(ctx, W - 216, 470, 188, 218, 0.78);
  text(ctx, 'Your Run', W - 122, 496, 17, '#ffd98a');
  const lines = [
    `Deck: ${run.deck.length} cards`,
    `Relics: ${run.relics.length}`,
    `Gold: ${run.gold}`,
    `Slain: ${G.stats.kills}`,
    `Turns: ${G.stats.turns}`,
  ];
  lines.forEach((line, i) => text(ctx, line, W - 122, 532 + i * 28, 15.5, PAL.ink, 'center', 500,
    '"Segoe UI", system-ui, sans-serif'));
}

function intentLabel(enemy, player) {
  const move = enemy.intent;
  if (!move) return null;
  if (move.kind === 'attack') {
    let dmg = move.dmg + enemy.strength;
    if (enemy.weak > 0) dmg = Math.floor(dmg * 0.75);
    if (player.vuln > 0) dmg = Math.floor(dmg * 1.5);
    dmg = Math.max(0, dmg);
    return { icon: '⚔', color: '#ff8a7a', label: move.hits > 1 ? `${dmg}×${move.hits}` : `${dmg}`, name: move.label };
  }
  if (move.kind === 'block') return { icon: '⛨', color: '#7fb2d9', label: `${move.amt}`, name: move.label };
  if (move.kind === 'buff') return { icon: '▲', color: '#ffb36b', label: `Str+${move.str}`, name: move.label };
  const parts = [];
  if (move.weak) parts.push(`Weak ${move.weak}`);
  if (move.vuln) parts.push(`Vuln ${move.vuln}`);
  if (move.scorch) parts.push(`Burn ${move.scorch}`);
  return { icon: '✦', color: '#c88cff', label: parts.join(' · '), name: move.label };
}

export function enemyPositions(count) {
  if (count === 1) return [{ x: 930, y: 472, s: 1.18 }];
  if (count === 2) return [{ x: 800, y: 472, s: 1.02 }, { x: 1062, y: 472, s: 1.02 }];
  return [{ x: 700, y: 472, s: 0.92 }, { x: 930, y: 462, s: 0.98 }, { x: 1140, y: 472, s: 0.92 }];
}

function drawCombat(ctx, G, t) {
  const c = G.combat;
  const isBoss = c.enemies.some((e) => e.boss);
  background(ctx, t, isBoss ? 'boss' : 'descent');
  topBar(ctx, G);
  text(ctx, c.title, W / 2, 80, 24, isBoss ? '#ff8ab0' : '#ffd98a');
  text(ctx, `Turn ${c.turn}`, W / 2, 106, 15, PAL.dim, 'center', 600, '"Segoe UI", system-ui, sans-serif');

  // Hero.
  const heroX = 248, heroY = 472;
  drawHero(ctx, heroX, heroY, 1.12, t, c.heroFlash > 0);
  if (c.block > 0) {
    ctx.strokeStyle = 'rgba(127,178,217,0.55)'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.ellipse(heroX, heroY - 96, 86, 116, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(180,220,255,0.3)'; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.ellipse(heroX, heroY - 96, 86, 116, 0, Math.PI * 1.1, Math.PI * 1.55); ctx.stroke();
  }
  text(ctx, 'You — the Ember Knight', heroX, heroY + 30, 16, PAL.ink);
  hpBar(ctx, heroX - 92, heroY + 42, 184, G.run.hp, G.run.maxHp, 19);
  statusChips(ctx, heroX - 92, heroY + 65, c);
  if (c.powers.length) {
    const label = c.powers.map((p) => CARDS[p.id].name + (p.amt > 1 ? ` ×${p.amt}` : '')).join(' · ');
    text(ctx, `✦ ${label}`, heroX, heroY - 222, 15, '#c8a8ff', 'center', 600,
      '"Segoe UI", system-ui, sans-serif');
  }

  // Enemies.
  const positions = enemyPositions(c.enemies.length);
  c.enemies.forEach((enemy, i) => {
    const pos = positions[i];
    const lunge = enemy.lunge > 0 ? Math.sin((1 - enemy.lunge) * Math.PI) * -46 : 0;
    const dead = enemy.hp <= 0;
    ctx.save();
    if (dead) ctx.globalAlpha = Math.max(0, enemy.deathFade);
    drawEnemyFigure(ctx, enemy.kind, pos.x + lunge, pos.y, pos.s * (enemy.boss ? 1.22 : 1), t + i * 1.7, enemy.flash > 0);
    ctx.restore();
    if (dead) return;
    const topY = pos.y - (enemy.boss ? 268 : 232) * pos.s;
    // Intent bubble.
    const intent = intentLabel(enemy, c);
    if (intent) {
      ctx.font = '700 17px "Segoe UI", system-ui, sans-serif';
      const label = `${intent.icon} ${intent.label}`;
      const w = Math.max(76, ctx.measureText(label).width + 30);
      const bx = pos.x - w / 2, by = topY - 52;
      ctx.fillStyle = 'rgba(14,10,24,0.92)';
      rr(ctx, bx, by, w, 40, 20); ctx.fill();
      ctx.strokeStyle = intent.color; ctx.lineWidth = 2.2;
      rr(ctx, bx, by, w, 40, 20); ctx.stroke();
      ctx.fillStyle = 'rgba(14,10,24,0.92)';
      ctx.beginPath();
      ctx.moveTo(pos.x - 8, by + 38); ctx.lineTo(pos.x + 8, by + 38); ctx.lineTo(pos.x, by + 52);
      ctx.closePath(); ctx.fill();
      text(ctx, label, pos.x, by + 21, 18, intent.color, 'center', 700, '"Segoe UI", system-ui, sans-serif');
      if (G.mouse.x >= bx && G.mouse.x <= bx + w && G.mouse.y >= by && G.mouse.y <= by + 40) {
        G.ui.tooltip = `${enemy.name} intends: ${intent.name}`;
      }
    }
    text(ctx, enemy.name, pos.x, pos.y + 30, 16.5, PAL.ink);
    hpBar(ctx, pos.x - 88, pos.y + 42, 176, enemy.hp, enemy.maxHp, 18);
    statusChips(ctx, pos.x - 88, pos.y + 64, enemy);
    if (c.selected !== null && !cardDef(c.hand[c.selected]).aoe && cardNeedsTarget(c.hand[c.selected])) {
      const pulse = 1 + Math.sin(t * 5) * 0.04;
      ctx.strokeStyle = 'rgba(255,196,107,0.9)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(pos.x, pos.y - 100 * pos.s, 104 * pos.s * pulse, 128 * pos.s * pulse, 0, 0, Math.PI * 2); ctx.stroke();
      text(ctx, 'click to strike', pos.x, topY - 70, 14, '#ffd98a', 'center', 600,
        '"Segoe UI", system-ui, sans-serif');
    }
    G.ui.enemies.push({ index: i, x: pos.x - 100 * pos.s, y: pos.y - 240 * pos.s, w: 200 * pos.s, h: 250 * pos.s });
  });

  // Combat log (last lines, left).
  ctx.textAlign = 'left';
  c.log.slice(-4).forEach((line, i, arr) => {
    text(ctx, line, 26, 150 + i * 22, 14.5, i === arr.length - 1 ? '#e9dfc9' : PAL.faint, 'left', 500,
      '"Segoe UI", system-ui, sans-serif');
  });

  drawHand(ctx, G, t);
}

export function cardNeedsTarget(card) {
  const def = cardDef(card);
  return (def.dmg !== undefined || def.vuln !== undefined || def.weak !== undefined || def.burn !== undefined) && !def.aoe;
}

function drawHand(ctx, G, t) {
  const c = G.combat;
  // Energy orb.
  const ex = 92, ey = 636;
  const glow = ctx.createRadialGradient(ex, ey, 6, ex, ey, 74);
  glow.addColorStop(0, 'rgba(255,180,90,0.55)');
  glow.addColorStop(1, 'rgba(255,120,50,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(ex, ey, 74, 0, Math.PI * 2); ctx.fill();
  const orb = ctx.createRadialGradient(ex - 12, ey - 14, 6, ex, ey, 52);
  orb.addColorStop(0, '#ffe9b8');
  orb.addColorStop(0.55, '#ff9a3d');
  orb.addColorStop(1, '#b84d14');
  ctx.fillStyle = orb;
  ctx.beginPath(); ctx.arc(ex, ey, 46, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffd98a'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(ex, ey, 46, 0, Math.PI * 2); ctx.stroke();
  motif(ctx, 'kindling', ex, ey - 14, 0.5);
  text(ctx, `${c.energy}/${c.maxEnergy}`, ex, ey + 22, 24, '#2a1608', 'center', 800,
    '"Segoe UI", system-ui, sans-serif');
  text(ctx, 'ENERGY', ex, ey + 58, 12.5, PAL.dim, 'center', 700, '"Segoe UI", system-ui, sans-serif');

  // Piles.
  pile(ctx, G, 'draw', 196, 648, c.drawPile.length, 'Draw', '#46365c');
  pile(ctx, G, 'discard', 1076, 648, c.discard.length, 'Discard', '#3d3350');
  if (c.exhaustPile.length) pile(ctx, G, 'exhaust', 1156, 648, c.exhaustPile.length, 'Exhaust', '#571f3d');

  // End turn.
  button(ctx, G, 'endturn', 1096, 540, 158, 56, 'End Turn ⏎', { primary: c.phase === 'player', size: 20, enabled: c.phase === 'player' });

  // Hand: fanned cards along the bottom.
  const n = c.hand.length;
  const cardW = n > 7 ? 112 : 126;
  const spread = n > 1 ? Math.min(cardW - 6, (780 - cardW) / (n - 1)) : cardW;
  const totalW = spread * (n - 1) + cardW;
  const startX = W / 2 - totalW / 2 + 24;
  c.hand.forEach((card, i) => {
    const def = cardDef(card);
    const affordable = def.cost <= c.energy && c.phase === 'player';
    const isSel = c.selected === i;
    const baseX = startX + i * spread;
    const fan = n > 1 ? (i / (n - 1) - 0.5) : 0;
    let y = 720 - cardW * 1.42 + 20 + Math.abs(fan) * 16;
    const rect = { index: i, x: baseX, y, w: cardW, h: cardW * 1.42 };
    const hovered = G.mouse.x >= rect.x && G.mouse.x <= rect.x + rect.w &&
      G.mouse.y >= rect.y && G.mouse.y <= 720 &&
      c.hand.every((_, j) => j <= i || G.mouse.x < startX + j * spread);
    if (hovered && c.phase === 'player') y -= 46;
    if (isSel) y -= 64;
    rect.y = y;
    G.ui.hand.push(rect);
    drawCard(ctx, card, baseX, y, cardW, {
      angle: fan * 0.09, affordable, selected: isSel, dim: !affordable && def.type !== 'curse',
    });
    // Number key hint, bottom-right so it never covers the card name.
    const badgeY = Math.min(706, y + cardW * 1.42 - 34);
    ctx.fillStyle = 'rgba(12,9,20,0.85)';
    ctx.beginPath(); ctx.arc(baseX + cardW - 15, badgeY, 11, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,220,190,0.5)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(baseX + cardW - 15, badgeY, 11, 0, Math.PI * 2); ctx.stroke();
    text(ctx, String(i + 1), baseX + cardW - 15, badgeY + 0.5, 13, PAL.ink, 'center', 700,
      '"Segoe UI", system-ui, sans-serif');
  });
  if (c.phase === 'enemy') {
    text(ctx, 'Enemy turn…', W / 2, 470, 22, '#ff8a7a');
  } else if (c.selected !== null) {
    text(ctx, 'Choose a target — or click the card again to cancel', W / 2, 470, 17, '#ffd98a');
  }
}

function pile(ctx, G, id, x, y, count, label, color) {
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  rr(ctx, x - 30, y - 42, 62, 86, 8); ctx.fill();
  ctx.fillStyle = color;
  rr(ctx, x - 33, y - 46, 62, 86, 8); ctx.fill();
  ctx.strokeStyle = '#7d669e'; ctx.lineWidth = 2;
  rr(ctx, x - 33, y - 46, 62, 86, 8); ctx.stroke();
  motif(ctx, 'kindling', x - 2, y - 16, 0.55);
  text(ctx, String(count), x - 2, y + 18, 21, PAL.ink, 'center', 800, '"Segoe UI", system-ui, sans-serif');
  text(ctx, label, x - 2, y + 56, 13, PAL.dim, 'center', 600, '"Segoe UI", system-ui, sans-serif');
  G.ui.buttons.push({ id: `pile-${id}`, x: x - 36, y: y - 48, w: 68, h: 92 });
}

function drawReward(ctx, G, t) {
  background(ctx, t);
  topBar(ctx, G);
  const r = G.reward;
  motif(ctx, 'kindling', W / 2, 128, 0.9);
  text(ctx, 'Victory!', W / 2, 196, 52, '#ffd98a', 'center', 800);
  const spoils = [`+${r.gold} gold`];
  if (r.relic) spoils.push(`Relic: ${RELICS[r.relic].name}`);
  if (r.healed) spoils.push(`Healed ${r.healed} HP`);
  text(ctx, spoils.join('   ·   '), W / 2, 240, 19, PAL.gold, 'center', 600,
    '"Segoe UI", system-ui, sans-serif');
  if (r.relic) {
    text(ctx, RELICS[r.relic].text, W / 2, 268, 15.5, PAL.dim, 'center', 500,
      '"Segoe UI", system-ui, sans-serif');
  }
  text(ctx, 'Choose a card to add to your deck', W / 2, 308, 21, PAL.ink);
  const cardW = 196;
  r.cards.forEach((card, i) => {
    const x = W / 2 + (i - 1) * 248 - cardW / 2;
    const hover = G.mouse.x >= x && G.mouse.x <= x + cardW && G.mouse.y >= 340 && G.mouse.y <= 340 + cardW * 1.42;
    const y = hover ? 326 : 340;
    if (hover) {
      ctx.strokeStyle = 'rgba(255,196,107,0.7)'; ctx.lineWidth = 3;
      rr(ctx, x - 7, y - 7, cardW + 14, cardW * 1.42 + 14, 18); ctx.stroke();
    }
    drawCard(ctx, card, x, y, cardW, {});
    G.ui.rewardCards.push({ index: i, x, y, w: cardW, h: cardW * 1.42 });
  });
  button(ctx, G, 'skip-reward', W / 2 - 110, 648, 220, 48, 'Skip — take none', { size: 17 });
}

function drawRest(ctx, G, t) {
  background(ctx, t);
  topBar(ctx, G);
  // Campfire scene.
  drawHero(ctx, 400, 540, 1.15, t, false);
  const fx = 640, fy = 540;
  shadow(ctx, fx, fy + 8, 90);
  ctx.fillStyle = '#4a4a55';
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath(); ctx.ellipse(fx + Math.cos(a) * 62, fy + Math.sin(a) * 14, 17, 11, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.strokeStyle = '#6b4632'; ctx.lineWidth = 13; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(fx - 44, fy - 2); ctx.lineTo(fx + 40, fy - 22); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(fx + 44, fy - 2); ctx.lineTo(fx - 40, fy - 22); ctx.stroke();
  const flicker = 1 + Math.sin(t * 9) * 0.07;
  motif(ctx, 'wildfire', fx, fy - 58, 1.5 * flicker);
  const glow = ctx.createRadialGradient(fx, fy - 50, 10, fx, fy - 50, 260);
  glow.addColorStop(0, 'rgba(255,170,90,0.4)');
  glow.addColorStop(1, 'rgba(255,120,50,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(fx, fy - 50, 260, 0, Math.PI * 2); ctx.fill();

  panel(ctx, 770, 150, 430, 420);
  text(ctx, 'A Quiet Landing', 985, 196, 32, '#ffd98a');
  wrap(ctx, 'The ash settles. For a little while, the mountain lets you breathe. ' +
    'Rest, or hone a card by the firelight.', 985, 248, 370, 24, 16.5, '#e9dfc9');
  if (G.restMode === 'upgrade') {
    text(ctx, 'Choose a card to upgrade:', 985, 306, 17, PAL.ink);
    G.restChoices.forEach((card, i) => {
      const x = 806 + i * 128;
      const hover = G.mouse.x >= x && G.mouse.x <= x + 116 && G.mouse.y >= 330 && G.mouse.y <= 330 + 165;
      drawCard(ctx, card, x, hover ? 320 : 330, 116, {});
      G.ui.rewardCards.push({ index: i, x, y: hover ? 320 : 330, w: 116, h: 165 });
    });
    button(ctx, G, 'rest-back', 885, 516, 200, 44, 'Back', { size: 17 });
  } else {
    button(ctx, G, 'rest-heal', 830, 320, 310, 58, `Rest — heal ${G.restHeal} HP`, { primary: true, size: 19 });
    button(ctx, G, 'rest-upgrade', 830, 394, 310, 58, 'Upgrade a card', { size: 19, enabled: G.run.deck.some((c) => !c.up && CARDS[c.id].upgrade) });
    button(ctx, G, 'rest-leave', 830, 468, 310, 50, 'Leave without resting', { size: 17 });
  }
}

function drawEvent(ctx, G, t) {
  background(ctx, t, 'map');
  topBar(ctx, G);
  const ev = G.event;
  panel(ctx, 290, 110, 700, 520);
  motif(ctx, ev.art === 'shrine' ? 'eye' : ev.art === 'forge' ? 'hammer' : ev.art === 'pilgrim' ? 'lantern' : 'phoenix',
    W / 2, 196, 1.05);
  text(ctx, ev.title, W / 2, 268, 36, '#ffd98a');
  if (G.eventResult) {
    wrap(ctx, G.eventResult, W / 2, 340, 580, 27, 19, '#e9dfc9');
    button(ctx, G, 'event-continue', W / 2 - 130, 500, 260, 56, 'Continue', { primary: true, size: 20 });
    return;
  }
  wrap(ctx, ev.body, W / 2, 330, 580, 26, 17.5, '#e9dfc9');
  ev.choices.forEach((choice, i) => {
    const enabled = !choice.need || (choice.need.gold === undefined || G.run.gold >= choice.need.gold);
    const y = 402 + i * 74;
    button(ctx, G, `event-${i}`, W / 2 - 270, y, 540, 60, '', { enabled });
    text(ctx, choice.label, W / 2 - 240, y + 30, 19, enabled ? PAL.ink : PAL.faint, 'left', 700);
    text(ctx, choice.hint, W / 2 + 240, y + 30, 15.5, enabled ? PAL.dim : PAL.faint, 'right', 500,
      '"Segoe UI", system-ui, sans-serif');
  });
}

function drawTreasure(ctx, G, t) {
  background(ctx, t);
  topBar(ctx, G);
  drawHero(ctx, 420, 540, 1.15, t, false);
  // Chest.
  const x = 760, y = 470;
  shadow(ctx, x, y + 78, 110);
  const glow = ctx.createRadialGradient(x, y - 30, 8, x, y - 30, 210);
  glow.addColorStop(0, 'rgba(255,210,120,0.55)');
  glow.addColorStop(1, 'rgba(255,170,60,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, y - 30, 210, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#6b4632';
  rr(ctx, x - 95, y - 10, 190, 86, 10); ctx.fill();
  ctx.fillStyle = '#7d5439';
  ctx.beginPath();
  ctx.moveTo(x - 95, y - 8); ctx.quadraticCurveTo(x, y - 84, x + 95, y - 8);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f5c451';
  ctx.fillRect(x - 95, y - 16, 190, 12);
  ctx.fillRect(x - 12, y - 66, 24, 142);
  ctx.beginPath(); ctx.arc(x, y - 2, 19, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8a5a1e';
  ctx.beginPath(); ctx.arc(x, y - 6, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(x - 3, y - 4, 6, 12);
  motif(ctx, 'idol', x, y - 118, 0.9);
  text(ctx, 'A Cache of the Old Court', W / 2, 150, 38, '#ffd98a');
  const r = G.reward;
  wrap(ctx, `Inside: ${r.gold} gold${r.relic ? ` and the ${RELICS[r.relic].name}. ${RELICS[r.relic].text}` : '.'}`,
    W / 2, 206, 680, 27, 19, '#e9dfc9');
  button(ctx, G, 'treasure-take', W / 2 - 140, 600, 280, 58, 'Take it all', { primary: true, size: 21 });
}

function drawEnd(ctx, G, t, won) {
  background(ctx, t, won ? 'descent' : 'boss');
  if (won) {
    drawHero(ctx, W / 2, 540, 1.3, t, false);
    text(ctx, 'THE FIRE GOES OUT', W / 2, 150, 58, '#ffd98a', 'center', 800);
    wrap(ctx, 'The Ashbound King crumbles to cold cinder. Dawn comes up grey and ' +
      'quiet over the mountain, and for the first time in a hundred years, it is only ash — not fire.',
      W / 2, 226, 720, 28, 19, '#e9dfc9');
  } else {
    drawEnemyFigure(ctx, 'king', W / 2, 540, 1.25, t, false);
    text(ctx, 'THE MOUNTAIN KEEPS YOU', W / 2, 150, 52, '#ff8ab0', 'center', 800);
    wrap(ctx, 'Your lantern gutters and dies among the cinders. Somewhere above, ' +
      'the King settles back onto his throne of ash, and waits for the next climber.',
      W / 2, 226, 720, 28, 19, '#e9dfc9');
  }
  const s = G.stats;
  panel(ctx, W / 2 - 270, 292, 540, 128, 0.82);
  const rows = [
    [`Floors climbed`, `${Math.min(G.run.floor + 1, 9)} / 9`],
    [`Enemies slain`, `${s.kills}`],
    [`Cards in deck`, `${G.run.deck.length}`],
    [`Relics found`, `${G.run.relics.length}`],
    [`Gold gathered`, `${s.goldEarned}`],
    [`Turns fought`, `${s.turns}`],
  ];
  rows.forEach(([label, value], i) => {
    const col = i % 3, row = Math.floor(i / 3);
    const x = W / 2 - 180 + col * 180;
    text(ctx, value, x, 330 + row * 52, 26, '#ffd98a', 'center', 800, '"Segoe UI", system-ui, sans-serif');
    text(ctx, label, x, 356 + row * 52, 13.5, PAL.dim, 'center', 600, '"Segoe UI", system-ui, sans-serif');
  });
  button(ctx, G, 'restart', W / 2 - 160, 600, 320, 60, won ? 'Descend Again (R)' : 'Try Again (R)', { primary: true, size: 21 });
}

function drawDeckOverlay(ctx, G) {
  ctx.fillStyle = 'rgba(6,4,12,0.82)';
  ctx.fillRect(0, 0, W, H);
  const cards = G.deckViewCards;
  text(ctx, G.deckViewTitle, W / 2, 58, 32, '#ffd98a');
  text(ctx, `${cards.length} cards · click anywhere or press Esc to close`, W / 2, 92, 15, PAL.dim,
    'center', 500, '"Segoe UI", system-ui, sans-serif');
  const perRow = 7;
  const cardW = 148;
  const rows = Math.ceil(cards.length / perRow);
  const scale = rows > 3 ? 0.82 : 1;
  const w = cardW * scale;
  cards.forEach((card, i) => {
    const col = i % perRow, row = Math.floor(i / perRow);
    const rowCount = Math.min(perRow, cards.length - row * perRow);
    const x = W / 2 - (rowCount * (w + 14) - 14) / 2 + col * (w + 14);
    const y = 118 + row * (w * 1.42 + 16);
    drawCard(ctx, card, x, y, w, {});
  });
  button(ctx, G, 'close-overlay', W / 2 - 90, H - 62, 180, 44, 'Close', { size: 17 });
}

function drawHelp(ctx, G) {
  ctx.fillStyle = 'rgba(6,4,12,0.82)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 290, 70, 700, 580);
  text(ctx, 'How to Play', W / 2, 118, 36, '#ffd98a');
  const lines = [
    ['Goal', 'Climb 9 floors and defeat the Ashbound King. If your HP reaches 0, the run ends.'],
    ['Map', 'Click a glowing room to travel there: battles, elites, rests, events, treasure.'],
    ['Combat', 'You draw 5 cards and gain 3 Energy each turn. Click a card to play it; ' +
      'attacks ask you to click a target. Number keys 1–9 play cards, Space ends your turn.'],
    ['Intents', 'The bubble over each enemy shows what it will do next: ⚔ attack, ⛨ block, ▲ buff, ✦ hex.'],
    ['Block', 'Absorbs damage, then fades at the start of your next turn.'],
    ['Statuses', 'Vulnerable: +50% damage taken. Weak: −25% damage dealt. Burn: ticks at turn start, then fades by 1. Strength adds to every hit.'],
    ['Deckbuilding', 'Win fights to draft 1 of 3 cards. Rest sites heal or upgrade a card. ' +
      'Elites and treasure grant relics with lasting effects.'],
    ['Keys', 'D deck · M map peek · Esc close · R restart after the run · ♪ mute'],
  ];
  let y = 168;
  for (const [head, body] of lines) {
    text(ctx, head, 340, y, 17, PAL.ember, 'left', 700);
    const used = wrap(ctx, body, 700, y, 470, 22, 15.5, '#e9dfc9');
    y += Math.max(30, used * 22 + 12);
  }
  button(ctx, G, 'close-overlay', W / 2 - 90, 586, 180, 46, 'Close', { size: 17 });
}

function drawFx(ctx, G) {
  for (const fx of G.fx) {
    const p = fx.age / fx.life;
    if (fx.kind === 'text') {
      ctx.save();
      ctx.globalAlpha = 1 - p * p;
      text(ctx, fx.label, fx.x, fx.y - p * 64, fx.size || 26, fx.color, 'center', 800,
        '"Segoe UI", system-ui, sans-serif');
      ctx.restore();
    } else if (fx.kind === 'particles') {
      for (const part of fx.parts) {
        const x = fx.x + part.vx * fx.age;
        const y = fx.y + part.vy * fx.age + 160 * fx.age * fx.age;
        ctx.save();
        ctx.globalAlpha = (1 - p) * 0.9;
        ctx.fillStyle = part.color;
        ctx.beginPath(); ctx.arc(x, y, part.r * (1 - p * 0.5), 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    } else if (fx.kind === 'slash') {
      ctx.save();
      ctx.globalAlpha = 1 - p;
      ctx.strokeStyle = fx.color || '#ffd98a';
      ctx.lineWidth = 7 - p * 4;
      ctx.lineCap = 'round';
      const sweep = -0.9 + p * 1.8;
      ctx.beginPath();
      ctx.arc(fx.x, fx.y, 78, sweep, sweep + 1.1);
      ctx.stroke();
      ctx.restore();
    } else if (fx.kind === 'ring') {
      ctx.save();
      ctx.globalAlpha = (1 - p) * 0.8;
      ctx.strokeStyle = fx.color || '#ffc46b';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(fx.x, fx.y, 30 + p * 110, 22 + p * 80, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
  }
  if (G.toast && G.toastAge < 2.6) {
    const a = G.toastAge < 0.25 ? G.toastAge / 0.25 : G.toastAge > 2.1 ? (2.6 - G.toastAge) / 0.5 : 1;
    ctx.save();
    ctx.globalAlpha = Math.max(0, a);
    ctx.font = '600 18px "Segoe UI", system-ui, sans-serif';
    const w = ctx.measureText(G.toast).width + 44;
    panel(ctx, W / 2 - w / 2, 596, w, 46, 0.94);
    text(ctx, G.toast, W / 2, 620, 18, '#ffd98a', 'center', 600, '"Segoe UI", system-ui, sans-serif');
    ctx.restore();
  }
}

export function render(ctx, G) {
  G.ui = { buttons: [], hand: [], mapNodes: [], enemies: [], rewardCards: [], tooltip: null };
  const t = G.time;
  ctx.save();
  if (G.shake > 0) {
    const mag = G.shake * 14;
    ctx.translate((hash(Math.floor(t * 60)) - 0.5) * mag, (hash(Math.floor(t * 60) + 9) - 0.5) * mag);
  }
  switch (G.screen) {
    case 'title': drawTitle(ctx, G, t); break;
    case 'map': drawMap(ctx, G, t); break;
    case 'combat': drawCombat(ctx, G, t); break;
    case 'reward': drawReward(ctx, G, t); break;
    case 'rest': drawRest(ctx, G, t); break;
    case 'event': drawEvent(ctx, G, t); break;
    case 'treasure': drawTreasure(ctx, G, t); break;
    case 'victory': drawEnd(ctx, G, t, true); break;
    case 'defeat': drawEnd(ctx, G, t, false); break;
    default: drawTitle(ctx, G, t);
  }
  drawFx(ctx, G);
  ctx.restore();
  if (G.overlay === 'deck') drawDeckOverlay(ctx, G);
  else if (G.overlay === 'help') drawHelp(ctx, G);
  else if (G.overlay === 'map' && G.screen === 'combat') {
    // Map peek during combat: draw the map over a dimmed combat scene.
    ctx.fillStyle = 'rgba(6,4,12,0.55)';
    ctx.fillRect(0, 0, W, H);
    const saved = G.ui;
    drawMap(ctx, G, t);
    G.ui.buttons = saved.buttons.concat([{ id: 'close-overlay', x: 0, y: 0, w: W, h: 60 }]);
    G.ui.mapNodes = [];
    text(ctx, 'Press M or Esc to return to the fight', W / 2, 700, 15, PAL.dim, 'center', 500,
      '"Segoe UI", system-ui, sans-serif');
  }
  tooltip(ctx, G);
}
