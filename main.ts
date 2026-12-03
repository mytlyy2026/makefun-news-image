// THE WORLD - 3 DECEMBER 2026
// A newspaper front page drawn entirely in code (Node 22, standard library only).
// It renders five verified news stories from 1-3 December 2026 plus two extra
// headlines, as a single 1024x1024 PNG written to entry.png.
//
// Run:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// The program is fully deterministic: no randomness, no clock, no network,
// no external files. Running it twice produces byte-identical output.

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';

// ---------------------------------------------------------------- canvas ----

const W: number = 1024;
const H: number = 1024;

// RGBA pixel buffer, filled with newspaper cream.
const px: Buffer = Buffer.alloc(W * H * 4);
for (let i = 0; i < W * H; i++) {
  px[i * 4] = 247;
  px[i * 4 + 1] = 242;
  px[i * 4 + 2] = 231;
  px[i * 4 + 3] = 255;
}

type RGB = [number, number, number];
const INK: RGB = [26, 26, 26];
const RED: RGB = [178, 34, 34];
const BLUE: RGB = [30, 58, 95];
const GOLD: RGB = [176, 141, 58];
const GREY: RGB = [90, 90, 86];
const WHITE: RGB = [255, 255, 255];
const SKY: RGB = [214, 228, 240];
const SEA: RGB = [46, 107, 138];
const PAPER2: RGB = [238, 231, 214];

function setPixel(x: number, y: number, c: RGB): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const o = (y * W + x) * 4;
  px[o] = c[0];
  px[o + 1] = c[1];
  px[o + 2] = c[2];
  px[o + 3] = 255;
}

function fillRect(x: number, y: number, w: number, h: number, c: RGB): void {
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) setPixel(xx, yy, c);
  }
}

function frameRect(x: number, y: number, w: number, h: number, c: RGB, t: number): void {
  fillRect(x, y, w, t, c);
  fillRect(x, y + h - t, w, t, c);
  fillRect(x, y, t, h, c);
  fillRect(x + w - t, y, t, h, c);
}

function hline(x: number, y: number, w: number, c: RGB, t: number): void {
  fillRect(x, y, w, t, c);
}

function vline(x: number, y: number, h: number, c: RGB, t: number): void {
  fillRect(x, y, t, h, c);
}

// Bresenham line, used for diagonals such as flames and roof slopes.
function line(x0: number, y0: number, x1: number, y1: number, c: RGB, t: number): void {
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  let x = x0;
  let y = y0;
  for (let guard = 0; guard < 4096; guard++) {
    fillRect(x - Math.floor(t / 2), y - Math.floor(t / 2), t, t, c);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y += sy;
    }
  }
}

function fillCircle(cx: number, cy: number, r: number, c: RGB): void {
  for (let yy = cy - r; yy <= cy + r; yy++) {
    const half = Math.floor(Math.sqrt(Math.max(0, r * r - (yy - cy) * (yy - cy))));
    for (let xx = cx - half; xx <= cx + half; xx++) setPixel(xx, yy, c);
  }
}

function ringCircle(cx: number, cy: number, r: number, c: RGB, t: number): void {
  for (let a = 0; a < 360; a += 2) {
    const rad = (a * Math.PI) / 180;
    for (let k = 0; k < t; k++) {
      setPixel(Math.round(cx + (r + k) * Math.cos(rad)), Math.round(cy + (r + k) * Math.sin(rad)), c);
    }
  }
}

// Filled triangle (scanline fill).
function triangle(x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, c: RGB): void {
  const minY = Math.min(y0, y1, y2);
  const maxY = Math.max(y0, y1, y2);
  for (let y = minY; y <= maxY; y++) {
    const xs: number[] = [];
    const edges: Array<[number, number, number, number]> = [
      [x0, y0, x1, y1],
      [x1, y1, x2, y2],
      [x2, y2, x0, y0],
    ];
    for (const [ax, ay, bx, by] of edges) {
      if ((ay <= y && by > y) || (by <= y && ay > y)) {
        xs.push(Math.round(ax + ((y - ay) * (bx - ax)) / (by - ay)));
      }
    }
    if (xs.length >= 2) {
      const lo = Math.min(...xs);
      const hi = Math.max(...xs);
      for (let x = lo; x <= hi; x++) setPixel(x, y, c);
    }
  }
}

// ------------------------------------------------------------- 5x7 font ----
// Hand-drawn bitmap font. Each glyph is 7 rows of 5 bits, most significant
// bit on the left. Only capitals, digits and common punctuation are needed:
// every string in this program is written in that set, so no glyph is ever
// missing and no text can come out garbled.

const FONT: Record<string, number[]> = {
  A: [14, 17, 17, 31, 17, 17, 17],
  B: [30, 17, 17, 30, 17, 17, 30],
  C: [14, 17, 16, 16, 16, 17, 14],
  D: [30, 17, 17, 17, 17, 17, 30],
  E: [31, 16, 16, 30, 16, 16, 31],
  F: [31, 16, 16, 30, 16, 16, 16],
  G: [14, 17, 16, 23, 17, 17, 15],
  H: [17, 17, 17, 31, 17, 17, 17],
  I: [14, 4, 4, 4, 4, 4, 14],
  J: [7, 2, 2, 2, 2, 18, 12],
  K: [17, 18, 20, 24, 20, 18, 17],
  L: [16, 16, 16, 16, 16, 16, 31],
  M: [17, 27, 21, 21, 17, 17, 17],
  N: [17, 25, 21, 19, 17, 17, 17],
  O: [14, 17, 17, 17, 17, 17, 14],
  P: [30, 17, 17, 30, 16, 16, 16],
  Q: [14, 17, 17, 17, 21, 18, 13],
  R: [30, 17, 17, 30, 20, 18, 17],
  S: [15, 16, 16, 14, 1, 1, 30],
  T: [31, 4, 4, 4, 4, 4, 4],
  U: [17, 17, 17, 17, 17, 17, 14],
  V: [17, 17, 17, 17, 17, 10, 4],
  W: [17, 17, 17, 21, 21, 27, 17],
  X: [17, 17, 10, 4, 10, 17, 17],
  Y: [17, 17, 10, 4, 4, 4, 4],
  Z: [31, 1, 2, 4, 8, 16, 31],
  '0': [14, 17, 19, 21, 25, 17, 14],
  '1': [4, 12, 4, 4, 4, 4, 14],
  '2': [14, 17, 1, 6, 8, 16, 31],
  '3': [31, 2, 4, 2, 1, 17, 14],
  '4': [2, 6, 10, 18, 31, 2, 2],
  '5': [31, 16, 30, 1, 1, 17, 14],
  '6': [6, 8, 16, 30, 17, 17, 14],
  '7': [31, 1, 2, 4, 8, 8, 8],
  '8': [14, 17, 17, 14, 17, 17, 14],
  '9': [14, 17, 17, 15, 1, 2, 12],
  ' ': [0, 0, 0, 0, 0, 0, 0],
  '.': [0, 0, 0, 0, 0, 12, 12],
  ',': [0, 0, 0, 0, 12, 4, 8],
  ':': [0, 12, 12, 0, 12, 12, 0],
  ';': [0, 12, 12, 0, 12, 4, 8],
  "'": [4, 4, 8, 0, 0, 0, 0],
  '"': [10, 10, 0, 0, 0, 0, 0],
  '(': [2, 4, 8, 8, 8, 4, 2],
  ')': [8, 4, 2, 2, 2, 4, 8],
  '-': [0, 0, 0, 14, 0, 0, 0],
  '/': [1, 2, 2, 4, 8, 8, 16],
  '&': [12, 18, 20, 8, 21, 18, 13],
  '%': [25, 26, 2, 4, 8, 11, 19],
  $: [4, 15, 20, 14, 5, 30, 4],
  '+': [0, 4, 4, 14, 4, 4, 0],
  '!': [4, 4, 4, 4, 4, 0, 4],
  '?': [14, 17, 1, 6, 4, 0, 4],
};

const CHAR_ADV: number = 6; // 5 pixels of glyph + 1 pixel of tracking

function textWidth(s: string, scale: number): number {
  return s.length * CHAR_ADV * scale - scale;
}

function drawChar(ch: string, x: number, y: number, scale: number, c: RGB): void {
  const glyph = FONT[ch];
  if (!glyph) return; // unknown characters render as a blank, never as noise
  for (let row = 0; row < 7; row++) {
    const bits = glyph[row] as number;
    for (let col = 0; col < 5; col++) {
      if ((bits >> (4 - col)) & 1) {
        fillRect(x + col * scale, y + row * scale, scale, scale, c);
      }
    }
  }
}

function drawText(s: string, x: number, y: number, scale: number, c: RGB): void {
  for (let i = 0; i < s.length; i++) {
    drawChar(s[i] as string, x + i * CHAR_ADV * scale, y, scale, c);
  }
}

function drawTextCentred(s: string, cx: number, y: number, scale: number, c: RGB): void {
  drawText(s, cx - Math.floor(textWidth(s, scale) / 2), y, scale, c);
}

// Greedy word wrap. Returns the y just below the last line drawn.
function drawWrapped(s: string, x: number, y: number, maxW: number, scale: number, lineH: number, c: RGB): number {
  const words = s.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const trial = cur === '' ? w : cur + ' ' + w;
    if (textWidth(trial, scale) <= maxW || cur === '') cur = trial;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur !== '') lines.push(cur);
  for (let i = 0; i < lines.length; i++) {
    drawText(lines[i] as string, x, y + i * lineH, scale, c);
  }
  return y + lines.length * lineH;
}

// ---------------------------------------------------------------- icons ----
// Every picture on the page is drawn from rectangles, circles, lines and
// triangles. No image files are used anywhere.

// 1. State visit: a dark train on a red carpet in front of a colonnade.
// All vertical positions are fractions of the box height, so the same
// drawing works in the tall hero box and the short column band.
function iconTrain(x: number, y: number, w: number, h: number): void {
  fillRect(x, y, w, h, SKY);
  const platY = y + Math.floor(h * 0.82);
  fillRect(x, platY, w, h - (platY - y), [196, 178, 150]); // platform
  // Colonnade behind the train.
  fillRect(x + 8, y + 6, w - 16, 8, PAPER2);
  const colH = Math.max(8, Math.floor(h * 0.2));
  for (let i = 0; i < 5; i++) {
    fillRect(x + 14 + Math.floor((i * (w - 28)) / 4), y + 14, 8, colH, PAPER2);
  }
  // Red carpet.
  fillRect(x, platY - 6, w, 6, RED);
  fillRect(x, platY - 8, w, 2, GOLD);
  // Train body.
  const ty = y + Math.floor(h * 0.34);
  const th = Math.max(20, platY - 8 - ty);
  fillRect(x + 14, ty, w - 28, th, BLUE);
  fillRect(x + 14, ty, w - 28, 6, [20, 40, 70]);
  // Windows, lit gold.
  const winH = Math.max(10, Math.floor(th * 0.42));
  for (let i = 0; i < 4; i++) {
    fillRect(x + 26 + i * 44, ty + 10, 28, winH, GOLD);
  }
  // Headlight and wheels.
  fillCircle(x + w - 22, ty + th - 8, 4, [255, 220, 120]);
  fillCircle(x + 34, ty + th, 6, INK);
  fillCircle(x + w - 40, ty + th, 6, INK);
  // Small flag on the roof.
  line(x + 30, ty - 14, x + 30, ty, RED, 3);
  triangle(x + 30, ty - 14, x + 50, ty - 9, x + 30, ty - 4, RED);
}

// 2. Buffett: a bust portrait - grey hair, glasses, dark suit, red tie.
// The portrait is scaled to ~85% of the band height and lifted so the
// shoulders end inside the icon box instead of being cut by its frame.
function iconBuffett(x: number, y: number, w: number, h: number): void {
  fillRect(x, y, w, h, [232, 221, 200]);
  const cx = x + Math.floor(w / 2);
  const headR = Math.max(12, Math.floor(h * 0.3));
  const headY = y + Math.floor(h * 0.36);
  // Shoulders / suit, kept to a centred portrait zone, not the full width.
  // The suit ends at 0.92h, fully inside the box.
  const shY = y + Math.floor(h * 0.62);
  const shBot = y + Math.floor(h * 0.92);
  const shHalf = 52;
  fillRect(cx - shHalf, shY, shHalf * 2, shBot - shY, BLUE);
  fillCircle(cx - shHalf, shY + 6, 11, BLUE);
  fillCircle(cx + shHalf, shY + 6, 11, BLUE);
  triangle(cx - 22, shY, cx + 22, shY, cx, shBot - 2, WHITE);
  triangle(cx - 6, shY + 6, cx + 6, shY + 6, cx, shBot - 4, RED);
  // Neck and head.
  fillRect(cx - 9, headY + headR - 7, 18, Math.max(6, shY - headY - headR + 7), [232, 180, 140]);
  fillCircle(cx, headY, headR, [240, 196, 158]);
  // Grey hair, kept inside the top of the box.
  fillCircle(cx - Math.floor(headR * 0.5), headY - Math.floor(headR * 0.65), Math.floor(headR * 0.4), WHITE);
  fillCircle(cx + Math.floor(headR * 0.5), headY - Math.floor(headR * 0.65), Math.floor(headR * 0.4), WHITE);
  fillCircle(cx, headY - Math.floor(headR * 0.8), Math.floor(headR * 0.45), WHITE);
  // Glasses.
  const gr = Math.max(5, Math.floor(headR * 0.32));
  ringCircle(cx - Math.floor(headR * 0.48), headY, gr, INK, 2);
  ringCircle(cx + Math.floor(headR * 0.48), headY, gr, INK, 2);
  line(cx - Math.floor(headR * 0.16), headY, cx + Math.floor(headR * 0.16), headY, INK, 2);
  // Smile.
  line(cx - 8, headY + Math.floor(headR * 0.6), cx + 8, headY + Math.floor(headR * 0.6), [150, 90, 60], 2);
}

// 3. Oil: a tanker on a blue sea, on fire. The hull tapers to a pointed
// bow (right) and stern (left) instead of running the full width; a white
// bridge tower and a funnel stand on the deck; two flames rise to about a
// third of the band height, with smoke above them. The $96 badge sits in
// the top-left corner, clear of the hull.
function iconTanker(x: number, y: number, w: number, h: number): void {
  fillRect(x, y, w, h, SKY);
  const seaY = y + Math.floor(h * 0.6);
  fillRect(x, seaY, w, h - (seaY - y), SEA);
  // Bridge tower (white) near the stern, with a dark window band.
  fillRect(x + 48, seaY - 26, 44, 26, WHITE);
  fillRect(x + 54, seaY - 20, 32, 8, [30, 58, 95]);
  // Funnel just behind the bridge, with a red top band.
  fillRect(x + 104, seaY - 28, 14, 28, [40, 40, 40]);
  fillRect(x + 104, seaY - 28, 14, 6, RED);
  // Smoke puffs rising from the funnel.
  fillCircle(x + 118, seaY - 36, 7, [120, 120, 116]);
  fillCircle(x + 134, seaY - 46, 9, GREY);
  // Flames mid-ship: orange outer, yellow inner, ~1/3 of the band tall.
  const flTop = y + Math.floor(h * 0.24);
  const fcx = x + Math.floor(w * 0.52);
  triangle(fcx - 26, seaY, fcx, flTop, fcx + 26, seaY, [230, 120, 20]);
  triangle(fcx - 14, seaY, fcx, flTop + 12, fcx + 14, seaY, [255, 200, 60]);
  triangle(fcx + 40, seaY, fcx + 56, flTop + 16, fcx + 72, seaY, [240, 150, 30]);
  // Smoke rising from the flames.
  fillCircle(fcx - 6, seaY - 44, 7, [120, 120, 116]);
  fillCircle(fcx + 8, seaY - 52, 8, GREY);
  // Hull with tapered bow (right) and stern (left).
  const hullH = Math.max(16, Math.floor(h * 0.26));
  const hullX0 = x + 34;
  const hullX1 = x + w - 34;
  fillRect(hullX0, seaY, hullX1 - hullX0, hullH, [140, 40, 32]);
  triangle(hullX1, seaY, x + w - 10, seaY + Math.floor(hullH / 2), hullX1, seaY + hullH, [140, 40, 32]);
  triangle(hullX0, seaY, x + 10, seaY + Math.floor(hullH / 2), hullX0, seaY + hullH, [140, 40, 32]);
  fillRect(hullX0, seaY, hullX1 - hullX0, 4, [90, 26, 22]); // deck edge
  // A low deck container between funnel and flames.
  fillRect(x + 132, seaY - 10, 58, 10, [90, 26, 22]);
  // Waves: white dashes plus foam where the hull meets the water.
  for (let i = 0; i < 6; i++) {
    fillRect(x + 12 + i * 74, y + h - 12, 34, 4, WHITE);
  }
  fillCircle(x + 30, seaY + hullH + 6, 4, WHITE);
  fillCircle(x + w - 34, seaY + hullH + 6, 4, WHITE);
  // Price badge, top-left corner, clear of the hull.
  fillRect(x + 6, y + 6, 84, 24, RED);
  drawText('$96', x + 14, y + 10, 2, WHITE);
}

// 4. Hearing: a witness testifies behind a desk, with a nameplate and a
// microphone; a computer chip with pins and an AI label stands top right.
function iconHearing(x: number, y: number, w: number, h: number): void {
  fillRect(x, y, w, h, [226, 232, 238]);
  // Witness behind the desk, left-centre: dark hair, suit, red tie.
  const wx = x + Math.floor(w * 0.34);
  const headR = 17;
  const headY = y + 30;
  const shY = y + 52;
  fillRect(wx - 34, shY, 68, 26, [30, 42, 66]);
  fillCircle(wx - 34, shY + 4, 10, [30, 42, 66]);
  fillCircle(wx + 34, shY + 4, 10, [30, 42, 66]);
  triangle(wx - 10, shY, wx + 10, shY, wx, shY + 24, WHITE);
  triangle(wx - 4, shY + 2, wx + 4, shY + 2, wx, shY + 22, RED);
  fillRect(wx - 7, headY + headR - 6, 14, 10, [232, 180, 140]);
  fillCircle(wx, headY, headR, [240, 196, 158]);
  fillCircle(wx - 8, headY - 10, 8, [40, 32, 26]);
  fillCircle(wx + 8, headY - 10, 8, [40, 32, 26]);
  fillCircle(wx, headY - 13, 9, [40, 32, 26]);
  // Desk across the lower part; it covers the witness below the chest.
  const deskY = y + Math.floor(h * 0.66);
  fillRect(x + 24, deskY, w - 48, h - (deskY - y), [122, 82, 52]);
  fillRect(x + 20, deskY - 5, w - 40, 7, [96, 62, 38]);
  // Nameplate HUANG standing on the desk, in front of the witness.
  const plateX = wx - 22;
  const plateY = deskY - 16;
  fillRect(plateX, plateY, 44, 14, WHITE);
  frameRect(plateX, plateY, 44, 14, INK, 1);
  drawText('HUANG', plateX + 8, plateY + 4, 1, INK);
  // Microphone on the desk.
  line(wx + 40, deskY - 4, wx + 52, deskY - 22, INK, 3);
  fillCircle(wx + 54, deskY - 24, 5, INK);
  // SENATE label on the desk front.
  drawText('SENATE', x + 40, deskY + 12, 2, WHITE);
  // Chip, top right: dark square, gold pins on all four sides, AI label.
  const chip = 40;
  const chipX = x + w - 60;
  const chipY = y + 10;
  fillRect(chipX, chipY, chip, chip, INK);
  fillRect(chipX + 7, chipY + 7, chip - 14, chip - 14, [40, 160, 110]);
  for (let i = 0; i < 3; i++) {
    fillRect(chipX + 10 + i * 11, chipY - 5, 4, 5, GOLD);
    fillRect(chipX + 10 + i * 11, chipY + chip, 4, 5, GOLD);
    fillRect(chipX - 5, chipY + 10 + i * 11, 5, 4, GOLD);
    fillRect(chipX + chip, chipY + 10 + i * 11, 5, 4, GOLD);
  }
  drawText('AI', chipX + 9, chipY + 13, 2, WHITE);
}

// 5. Capsized boat: an overturned hull (keel up) on rough waves, with two
// people in the water - one wearing an orange lifebuoy, one waving an arm.
function iconBoat(x: number, y: number, w: number, h: number): void {
  fillRect(x, y, w, h, SKY);
  const seaY = y + Math.floor(h * 0.55);
  fillRect(x, seaY, w, h - (seaY - y), SEA);
  // Overturned hull: a brown arch with a dark opening, keel fin on top.
  const cx = x + Math.floor(w * 0.4);
  fillCircle(cx, seaY, 38, [96, 62, 38]);
  fillCircle(cx, seaY + 10, 28, [58, 38, 22]);
  // Clip everything below the waterline back to sea.
  fillRect(x, seaY, w, h - (seaY - y), SEA);
  triangle(cx - 10, seaY - 36, cx + 10, seaY - 36, cx, seaY - 52, [70, 44, 26]);
  // A broken mast sticking out of the water, tilted right.
  line(cx + 62, seaY, cx + 94, seaY - 28, [70, 44, 26], 3);
  // Person in the water, wearing an orange lifebuoy around the waist.
  const p1x = x + Math.floor(w * 0.68);
  fillRect(p1x - 7, seaY + 2, 14, 14, [30, 42, 66]);
  fillCircle(p1x, seaY - 4, 6, [240, 196, 158]);
  ringCircle(p1x, seaY + 14, 10, [230, 90, 30], 4);
  // Second person, waving one arm for help.
  const p2x = x + Math.floor(w * 0.86);
  fillRect(p2x - 7, seaY + 2, 14, 14, [60, 60, 60]);
  fillCircle(p2x, seaY - 4, 6, [232, 180, 140]);
  line(p2x + 4, seaY + 2, p2x + 12, seaY - 16, [232, 180, 140], 3);
  // Rough waves: white dashes and foam at the waterline.
  for (let i = 0; i < 6; i++) {
    fillRect(x + 12 + i * 74, y + h - 12, 34, 4, WHITE);
  }
  fillCircle(cx - 42, seaY + 2, 4, WHITE);
  fillCircle(cx + 42, seaY + 2, 4, WHITE);
  fillCircle(p1x - 18, seaY + 3, 3, WHITE);
  fillCircle(p1x + 18, seaY + 3, 3, WHITE);
  fillCircle(p2x - 16, seaY + 3, 3, WHITE);
}

// ------------------------------------------------------------ page layout ----

const MX: number = 30; // side margin
const CW: number = W - MX * 2; // content width, 964

// A thin rule across the content width.
function rule(y: number, c: RGB, t: number): void {
  hline(MX, y, CW, c, t);
}

function drawKicker(s: string, x: number, y: number, c: RGB): void {
  drawText(s, x, y, 2, c);
}

// Hero story: icon on the left, text on the right.
function drawHero(
  x: number,
  y: number,
  w: number,
  h: number,
  icon: (x: number, y: number, w: number, h: number) => void,
  kicker: string,
  title: string,
  summary: string,
  source: string,
): void {
  const iw = 216;
  frameRect(x, y, iw, h, INK, 2);
  icon(x + 2, y + 2, iw - 4, h - 4);
  const tx = x + iw + 20;
  const tw = w - iw - 20;
  let cy = y + 6;
  drawKicker(kicker, tx, cy, RED);
  cy += 22;
  cy = drawWrapped(title, tx, cy, tw, 4, 32, INK);
  cy += 8;
  cy = drawWrapped(summary, tx, cy, tw, 2, 19, [58, 58, 54]);
  cy += 6;
  drawText(source, tx, cy, 2, GREY);
}

// Column story: icon band on top, then kicker, title, summary, source.
// The icon band is 108px tall and titles are scale 4; summaries are a
// single line (two for the boat story, where the unconfirmed toll must stay).
function drawColumn(
  x: number,
  y: number,
  w: number,
  h: number,
  icon: (x: number, y: number, w: number, h: number) => void,
  kicker: string,
  title: string,
  summary: string,
  source: string,
): void {
  const ih = 108;
  frameRect(x, y, w, ih, INK, 2);
  icon(x + 2, y + 2, w - 4, ih - 4);
  let cy = y + ih + 8;
  drawKicker(kicker, x, cy, RED);
  cy += 20;
  cy = drawWrapped(title, x, cy, w, 4, 30, INK);
  cy += 4;
  cy = drawWrapped(summary, x, cy, w, 2, 19, [58, 58, 54]);
  cy += 4;
  drawText(source, x, cy, 2, GREY);
}

// ----------------------------------------------------------------- page ----

// Outer double frame.
frameRect(12, 12, W - 24, H - 24, INK, 4);
frameRect(20, 20, W - 40, H - 40, INK, 1);

// Masthead.
drawTextCentred('THE WORLD', 512, 30, 8, INK);
hline(40, 94, W - 80, RED, 4);
hline(40, 102, W - 80, INK, 2);
drawTextCentred('3 DECEMBER 2026', 512, 110, 6, RED);
drawTextCentred('THURSDAY - SEVEN STORIES FROM AROUND THE GLOBE', 512, 158, 2, INK);
hline(MX, 178, CW, INK, 4);

// Story 1 (hero): Kim ends his first state visit to China, 1-3 Dec.
drawHero(
  MX, 188, CW, 150, iconTrain,
  'CHINA - NORTH KOREA',
  'KIM ENDS FIRST STATE VISIT TO CHINA',
  'XI AND KIM PLEDGE CLOSER TIES. FIRST STATE VISIT SINCE 1982.',
  'DEC 1-3 - AP / REUTERS',
);
rule(346, INK, 2);

// Story 2: Buffett died 1 December, aged 96.
drawColumn(
  MX, 354, 476, 237, iconBuffett,
  'USA - BUSINESS - DEC 1',
  'WARREN BUFFETT DIED AT 96',
  'BERKSHIRE: HE DIED PEACEFULLY IN OMAHA.',
  'DEC 1 - CNN',
);
// Story 3: oil near $96 after tankers hit mines near Hormuz.
drawColumn(
  MX + 488, 354, 476, 237, iconTanker,
  'ENERGY - MIDDLE EAST - DEC 3',
  'OIL NEAR $96 AS TANKERS HIT MINES',
  'BRENT UP A THIRD DAY; IRAN BLAMES MINES',
  'DEC 3 - REUTERS',
);
rule(599, INK, 2);

// Story 4: Nvidia chief testifies to the US Senate on 3 December.
drawColumn(
  MX, 607, 476, 256, iconHearing,
  'USA - TECH - DEC 3',
  "NVIDIA'S HUANG FACES SENATE HEARING",
  'HE TESTIFIES DEC 3 ON EXPORT CONTROLS.',
  'DEC 3 - USA TODAY',
);
// Story 5: migrant boat capsized 1 December; toll reported 2 December.
drawColumn(
  MX + 488, 607, 476, 256, iconBoat,
  'WEST AFRICA - MIGRANT BOAT - DEC 1',
  '224 FEARED DEAD AS BOAT CAPSIZED',
  'A SENEGALESE OFFICIAL TOLD THE BBC 224 ARE FEARED DEAD. IT IS NOT CONFIRMED.',
  'TOLL REPORTED DEC 2 - BBC',
);
rule(871, RED, 3);

// Also today: two more dated headlines for breadth.
drawText('ALSO TODAY', MX, 881, 3, RED);
drawText("SOUTH KOREA: SUPREME COURT UPHOLDS EX-FIRST LADY KIM'S 5 YEARS - DEC 3", MX, 907, 2, INK);
drawText('NORWAY: NOBEL PEACE PRIZE CHAIR NOT REAPPOINTED - DEC 2 - CNN', MX, 929, 2, INK);
rule(949, INK, 2);

// Sources line.
drawTextCentred('SOURCES: REUTERS, AP, CNN, BBC, USA TODAY - 3 DECEMBER 2026', 512, 963, 2, GREY);
drawTextCentred('EVENTS ARE DATED IN EACH STORY. UNCONFIRMED TOLLS ARE MARKED AS FEARED.', 512, 985, 2, GREY);

// ------------------------------------------------------------ PNG writer ----
// Hand-written PNG encoder: raw RGBA scanlines (filter 0) -> zlib deflate
// -> IHDR / IDAT / IEND chunks, each with a CRC32. Standard library only.

const CRC_TABLE: number[] = (() => {
  const table: number[] = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table.push(c >>> 0);
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = (CRC_TABLE[(c ^ buf[i] as number) & 0xff] as number) ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  const crc = crc32(Buffer.concat([Buffer.from(type, 'ascii'), data]));
  out.writeUInt32BE(crc, 8 + data.length);
  return out;
}

function encodePNG(): Buffer {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // colour type 6: RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace
  // One filter byte (0) per scanline, then the RGBA row.
  const raw = Buffer.alloc(H * (1 + W * 4));
  for (let y = 0; y < H; y++) {
    raw[y * (1 + W * 4)] = 0;
    px.copy(raw, y * (1 + W * 4) + 1, y * W * 4, (y + 1) * W * 4);
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

// ------------------------------------------------------------------ main ----

const outDir: string = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
mkdirSync(outDir, { recursive: true });
const png = encodePNG();
writeFileSync(join(outDir, 'entry.png'), png);
console.error(`wrote entry.png: ${png.length} bytes, ${W}x${H} pixels`);
