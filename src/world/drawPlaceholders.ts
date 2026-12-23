import type Phaser from 'phaser';
import type { CrowdKind } from '../config/crowds';

type G = Phaser.GameObjects.Graphics;

export function drawRiderPlaceholder(
  g: G,
  x: number,
  y: number,
  cadenceRpm: number,
  timeSec: number,
  palette: { jersey: number; helmet: number; frame: number; alpha?: number } = {
    jersey: 0x2b6cb0,
    helmet: 0xe85d8a,
    frame: 0xf0b429,
  },
): void {
  const alpha = palette.alpha ?? 1;
  const pedal = Math.sin(timeSec * Math.max(0.4, cadenceRpm / 60) * Math.PI * 2) * 6;
  g.fillStyle(0x000000, 0.28 * alpha);
  g.fillEllipse(x, y + 18, 78, 16);

  g.lineStyle(5, 0x1b1f1c, alpha);
  g.strokeCircle(x - 16, y + 10, 16);
  g.strokeCircle(x + 16, y + 10, 16);
  g.lineStyle(4, 0xd9dde2, alpha);
  g.strokeCircle(x - 16, y + 10, 16);
  g.strokeCircle(x + 16, y + 10, 16);

  g.lineStyle(4, palette.frame, alpha);
  g.beginPath();
  g.moveTo(x - 16, y + 10);
  g.lineTo(x, y - 8);
  g.lineTo(x + 16, y + 10);
  g.lineTo(x - 4, y + 10);
  g.strokePath();

  g.fillStyle(palette.jersey, alpha);
  g.fillRoundedRect(x - 12, y - 46, 24, 30, 6);
  g.fillStyle(0xf2d2b6, alpha);
  g.fillCircle(x, y - 54, 9);
  g.fillStyle(palette.helmet, alpha);
  g.fillEllipse(x, y - 60, 20, 10);

  g.lineStyle(3, 0xf2d2b6, alpha);
  g.beginPath();
  g.moveTo(x - 8, y - 20);
  g.lineTo(x - 10, y + 4 + pedal);
  g.moveTo(x + 8, y - 20);
  g.lineTo(x + 10, y + 4 - pedal);
  g.strokePath();
}

export function drawGhostRiderPlaceholder(g: G, x: number, y: number, cadenceRpm: number, timeSec: number, scale = 1): void {
  const s = Math.max(0.35, scale);
  drawRiderPlaceholder(g, x, y, cadenceRpm, timeSec, {
    jersey: 0x94a3b8,
    helmet: 0xcbd5e1,
    frame: 0xe2e8f0,
    alpha: 0.55,
  });
  g.lineStyle(2, 0xf4efe4, 0.35 * s);
  g.strokeCircle(x, y - 20, 28 * s);
}

export function drawCrowdPlaceholder(g: G, kind: CrowdKind, x: number, y: number, scale: number, timeSec: number): void {
  const s = scale;
  g.fillStyle(0x000000, 0.22);
  g.fillEllipse(x, y + 8 * s, 70 * s, 12 * s);

  if (kind === 'baishatun') drawBaishatun(g, x, y, s, timeSec);
  else if (kind === 'marathon') drawMarathon(g, x, y, s, timeSec);
  else drawPeloton(g, x, y, s, timeSec);
}

function drawBaishatun(g: G, x: number, y: number, s: number, t: number): void {
  const bob = Math.sin(t * 5) * 1.4 * s;
  // 香燈腳：橘帽、便裝，非敵對。
  for (let i = 0; i < 4; i++) {
    const px = x - 46 * s + i * 16 * s;
    const py = y - 8 * s + Math.sin(t * 5 + i) * 1.5 * s;
    g.fillStyle(0xf08a24, 1);
    g.fillCircle(px, py - 22 * s, 5 * s);
    g.fillStyle(i % 2 === 0 ? 0xe85d8a : 0x3d7ea6, 1);
    g.fillRoundedRect(px - 5 * s, py - 18 * s, 10 * s, 16 * s, 2 * s);
    g.fillStyle(0x2c3330, 1);
    g.fillRect(px - 4 * s, py - 2 * s, 3 * s, 8 * s);
    g.fillRect(px + 1 * s, py - 2 * s, 3 * s, 8 * s);
  }
  // 神轎：粉紅轎頂、金飾，轎班黃衣。
  g.fillStyle(0xf2c14e, 1);
  g.fillRect(x + 18 * s, y - 10 * s + bob, 8 * s, 16 * s);
  g.fillRect(x + 48 * s, y - 10 * s + bob, 8 * s, 16 * s);
  g.fillStyle(0xe85d8a, 1);
  g.fillRoundedRect(x + 16 * s, y - 34 * s + bob, 42 * s, 22 * s, 8 * s);
  g.fillStyle(0xd4a017, 1);
  g.fillTriangle(x + 37 * s, y - 44 * s + bob, x + 30 * s, y - 34 * s + bob, x + 44 * s, y - 34 * s + bob);
  g.lineStyle(2 * s, 0xc9a227, 1);
  g.beginPath();
  g.moveTo(x + 10 * s, y - 16 * s + bob);
  g.lineTo(x + 64 * s, y - 16 * s + bob);
  g.strokePath();
}

function drawMarathon(g: G, x: number, y: number, s: number, t: number): void {
  const colors = [0x4cc9f0, 0xf72585, 0xb8f2a1, 0xffd166, 0x90e0ef];
  for (let i = 0; i < 5; i++) {
    const px = x - 32 * s + i * 16 * s;
    const bounce = Math.abs(Math.sin(t * 8 + i * 0.7)) * 4 * s;
    const py = y - bounce;
    g.fillStyle(0xf2d2b6, 1);
    g.fillCircle(px, py - 24 * s, 4.5 * s);
    g.fillStyle(colors[i] ?? 0x4cc9f0, 1);
    g.fillRoundedRect(px - 5 * s, py - 20 * s, 10 * s, 14 * s, 2 * s);
    g.fillStyle(0xffffff, 1);
    g.fillRect(px - 3 * s, py - 16 * s, 6 * s, 4 * s);
    g.lineStyle(2 * s, 0x2c3330, 1);
    g.beginPath();
    g.moveTo(px - 2 * s, py - 6 * s);
    g.lineTo(px - 5 * s, py + 4 * s);
    g.moveTo(px + 2 * s, py - 6 * s);
    g.lineTo(px + 6 * s, py + 3 * s);
    g.strokePath();
  }
  g.fillStyle(0xff6b6b, 1);
  g.fillCircle(x + 40 * s, y - 46 * s, 7 * s);
  g.lineStyle(1.5 * s, 0xffffff, 1);
  g.strokeCircle(x + 40 * s, y - 46 * s, 7 * s);
}

function drawPeloton(g: G, x: number, y: number, s: number, t: number): void {
  for (let i = 0; i < 4; i++) {
    const px = x - 28 * s + (i % 2) * 22 * s;
    const py = y - Math.floor(i / 2) * 16 * s;
    const spin = t * 10 + i;
    g.lineStyle(2 * s, 0xd9dde2, 1);
    g.strokeCircle(px - 8 * s, py + 4 * s, 7 * s);
    g.strokeCircle(px + 8 * s, py + 4 * s, 7 * s);
    g.lineStyle(2 * s, 0x7bdff2, 1);
    g.beginPath();
    g.moveTo(px - 8 * s, py + 4 * s);
    g.lineTo(px, py - 4 * s);
    g.lineTo(px + 8 * s, py + 4 * s);
    g.strokePath();
    g.fillStyle(i === 0 ? 0xf0b429 : 0x4cc9f0, 1);
    g.fillRoundedRect(px - 5 * s, py - 16 * s, 10 * s, 12 * s, 2 * s);
    g.fillStyle(0xf2d2b6, 1);
    g.fillCircle(px, py - 20 * s, 4 * s);
    g.lineStyle(1.5 * s, 0xf2d2b6, 1);
    g.beginPath();
    g.moveTo(px, py - 6 * s);
    g.lineTo(px + Math.sin(spin) * 4 * s, py + 2 * s);
    g.strokePath();
  }
}
