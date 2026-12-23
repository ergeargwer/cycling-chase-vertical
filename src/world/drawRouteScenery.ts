import type Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, HORIZON_Y, VANISH_X } from '../config/constants';
import type { RouteDefinition, SceneryKind } from '../routes/routes';
import { roadHalfWidthAtY } from './projection';

type G = Phaser.GameObjects.Graphics;

export function drawRouteWorld(
  g: G,
  route: RouteDefinition,
  roadScroll: number,
): void {
  const p = route.palette;
  g.fillStyle(p.sky, 1);
  g.fillRect(0, 0, GAME_WIDTH, HORIZON_Y + 20);
  g.fillStyle(p.skyHorizon, 0.55);
  g.fillRect(0, HORIZON_Y - 28, GAME_WIDTH, 48);
  g.fillStyle(p.ground, 1);
  g.fillRect(0, HORIZON_Y, GAME_WIDTH, GAME_HEIGHT - HORIZON_Y);

  drawScenery(g, route.scenery, p.silhouette, p.accent);

  const near = roadHalfWidthAtY(GAME_HEIGHT);
  const far = roadHalfWidthAtY(HORIZON_Y + 8);
  g.fillStyle(p.road, 1);
  g.beginPath();
  g.moveTo(VANISH_X - far, HORIZON_Y + 8);
  g.lineTo(VANISH_X + far, HORIZON_Y + 8);
  g.lineTo(VANISH_X + near, GAME_HEIGHT);
  g.lineTo(VANISH_X - near, GAME_HEIGHT);
  g.closePath();
  g.fillPath();

  g.lineStyle(3, p.roadEdge, 0.85);
  g.beginPath();
  g.moveTo(VANISH_X - far, HORIZON_Y + 8);
  g.lineTo(VANISH_X - near, GAME_HEIGHT);
  g.moveTo(VANISH_X + far, HORIZON_Y + 8);
  g.lineTo(VANISH_X + near, GAME_HEIGHT);
  g.strokePath();

  g.fillStyle(p.lane, 0.7);
  for (let i = 0; i < 14; i++) {
    const y = HORIZON_Y + 20 + ((i * 48 + roadScroll) % (GAME_HEIGHT - HORIZON_Y));
    const half = roadHalfWidthAtY(y);
    const w = Math.max(2, half * 0.04);
    const h = Math.max(6, (y - HORIZON_Y) * 0.04);
    g.fillRect(VANISH_X - w / 2, y, w, h);
  }
}

function drawScenery(g: G, kind: SceneryKind, silhouette: number, accent: number): void {
  if (kind === 'old-street') drawOldStreet(g, silhouette, accent);
  else if (kind === 'riverside') drawRiverside(g, silhouette, accent);
  else if (kind === 'coast') drawCoast(g, silhouette, accent);
  else drawClimb(g, silhouette, accent);
}

function drawOldStreet(g: G, silhouette: number, accent: number): void {
  g.fillStyle(silhouette, 0.7);
  g.fillRect(18, HORIZON_Y - 46, 36, 46);
  g.fillRect(70, HORIZON_Y - 34, 28, 34);
  g.fillRect(GAME_WIDTH - 92, HORIZON_Y - 42, 40, 42);
  g.fillRect(GAME_WIDTH - 48, HORIZON_Y - 28, 26, 28);
  g.fillStyle(accent, 0.85);
  g.fillTriangle(18, HORIZON_Y - 46, 36, HORIZON_Y - 62, 54, HORIZON_Y - 46);
  g.fillTriangle(GAME_WIDTH - 92, HORIZON_Y - 42, GAME_WIDTH - 72, HORIZON_Y - 58, GAME_WIDTH - 52, HORIZON_Y - 42);
  g.fillStyle(0xf4efe4, 0.35);
  g.fillRect(26, HORIZON_Y - 28, 8, 10);
  g.fillRect(GAME_WIDTH - 80, HORIZON_Y - 26, 8, 10);
}

function drawRiverside(g: G, silhouette: number, accent: number): void {
  g.fillStyle(accent, 0.45);
  g.fillRect(0, HORIZON_Y + 18, GAME_WIDTH, 22);
  g.fillStyle(silhouette, 0.55);
  g.fillTriangle(VANISH_X - 18, HORIZON_Y - 8, VANISH_X, HORIZON_Y - 36, VANISH_X + 18, HORIZON_Y - 8);
  g.fillRect(VANISH_X - 14, HORIZON_Y - 8, 28, 16);
  g.fillStyle(0x4a7c59, 0.5);
  g.fillEllipse(48, HORIZON_Y + 8, 70, 18);
  g.fillEllipse(GAME_WIDTH - 56, HORIZON_Y + 10, 80, 16);
}

function drawCoast(g: G, silhouette: number, accent: number): void {
  g.fillStyle(accent, 0.5);
  g.fillRect(0, HORIZON_Y + 10, GAME_WIDTH, 36);
  g.fillStyle(silhouette, 0.65);
  g.fillTriangle(40, HORIZON_Y + 8, 110, HORIZON_Y - 38, 180, HORIZON_Y + 8);
  g.fillTriangle(GAME_WIDTH - 200, HORIZON_Y + 10, GAME_WIDTH - 120, HORIZON_Y - 28, GAME_WIDTH - 40, HORIZON_Y + 10);
  g.fillStyle(0xf4efe4, 0.35);
  g.fillEllipse(VANISH_X + 80, HORIZON_Y - 52, 36, 10);
}

function drawClimb(g: G, silhouette: number, accent: number): void {
  g.fillStyle(silhouette, 0.7);
  g.fillTriangle(0, HORIZON_Y + 12, 120, HORIZON_Y - 70, 250, HORIZON_Y + 12);
  g.fillTriangle(180, HORIZON_Y + 12, 320, HORIZON_Y - 88, 470, HORIZON_Y + 12);
  g.fillTriangle(360, HORIZON_Y + 12, 500, HORIZON_Y - 54, GAME_WIDTH, HORIZON_Y + 12);
  g.fillStyle(accent, 0.35);
  g.fillTriangle(90, HORIZON_Y - 28, 120, HORIZON_Y - 70, 150, HORIZON_Y - 28);
}
